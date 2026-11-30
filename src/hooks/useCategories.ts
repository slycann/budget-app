import { useCallback, useEffect, useRef, useState } from 'react';
import { nextCategoryColor, sortCategories } from '../lib/categories';
import { supabase, toError } from '../lib/supabase';
import type { Category, CategoryRule } from '../lib/types';

export type CategoryPatch = Partial<Pick<Category, 'name' | 'icon' | 'archived'>>;

/** What the dashboard can do with categories and rules. The preview page has an in-memory version. */
export interface CategoryActions {
  addCategory: (name: string, icon: string | null) => Promise<void>;
  updateCategory: (id: string, patch: CategoryPatch) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  /** Creates or replaces the rule for a (normalized) phrase. Rules saved here are 'manual'. */
  saveRule: (keyword: string, categoryId: string) => Promise<void>;
  deleteRule: (keyword: string) => Promise<void>;
  /** Counts a use of a rule. Best effort: failures are ignored. */
  recordRuleHit: (keyword: string) => void;
  /** Adds a rule that was saved elsewhere (by the AI step) to the list on this device. */
  rememberRule: (rule: CategoryRule) => void;
}

function upsertCategory(list: Category[], category: Category): Category[] {
  return sortCategories([...list.filter((c) => c.id !== category.id), category]);
}

function removeCategory(list: Category[], id: string | undefined): Category[] {
  return id && list.some((c) => c.id === id) ? list.filter((c) => c.id !== id) : list;
}

/** A duplicate name trips the database's unique constraint (23505); say it in plain words. */
function categoryError(error: { code?: string; message: string }, name?: string): Error {
  if (error.code === '23505') return new Error(`There's already a category called ${name ?? 'that'}.`);
  return toError(error);
}

/**
 * The household's categories and learned rules.
 * Categories stay live through Realtime. Rules aren't in the realtime publication, so they're
 * refetched whenever the subscription connects and whenever the app comes back into view.
 */
export function useCategories(householdId: string): { categories: Category[]; rules: CategoryRule[] } & CategoryActions {
  const [categories, setCategories] = useState<Category[]>([]);
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const categoriesRef = useRef(categories);
  const rulesRef = useRef(rules);
  useEffect(() => {
    categoriesRef.current = categories;
    rulesRef.current = rules;
  });

  const load = useCallback(async () => {
    const [cats, learned] = await Promise.all([
      supabase.from('categories').select('*').eq('household_id', householdId),
      supabase.from('category_rules').select('*').eq('household_id', householdId),
    ]);
    // Categories are a convenience: if they fail to load, the budget still works without them,
    // and the next refetch tries again.
    if (!cats.error) setCategories(sortCategories(cats.data as Category[]));
    if (!learned.error) setRules(learned.data as CategoryRule[]);
  }, [householdId]);

  useEffect(() => {
    // load() only sets state after awaiting the network, never synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void load();

    const topic = `categories:${householdId}:${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(topic)
      .on<Category>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories', filter: `household_id=eq.${householdId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') setCategories((list) => removeCategory(list, payload.old.id));
          else setCategories((list) => upsertCategory(list, payload.new));
        },
      )
      // Delete events can't be filtered by household and carry only the id; unknown ids are no-ops.
      .on<Category>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'categories' }, (payload) => {
        setCategories((list) => removeCategory(list, payload.old.id));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void load();
      });

    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [householdId, load]);

  const addCategory = useCallback(
    async (name: string, icon: string | null) => {
      const { data, error } = await supabase
        .from('categories')
        .insert({ household_id: householdId, name: name.trim(), icon, color: nextCategoryColor(categoriesRef.current) })
        .select()
        .single();
      if (error) throw categoryError(error, name.trim());
      setCategories((list) => upsertCategory(list, data as Category));
    },
    [householdId],
  );

  const updateCategory = useCallback(async (id: string, patch: CategoryPatch) => {
    const { data, error } = await supabase.from('categories').update(patch).eq('id', id).select().maybeSingle();
    if (error) throw categoryError(error, patch.name?.trim());
    if (!data) throw new Error('This category was deleted by someone else.');
    setCategories((list) => upsertCategory(list, data as Category));
  }, []);

  const deleteCategory = useCallback(async (id: string) => {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw toError(error);
    // The database clears the category from its entries and deletes its rules.
    setCategories((list) => removeCategory(list, id));
    setRules((list) => list.filter((r) => r.category_id !== id));
  }, []);

  const saveRule = useCallback(
    async (keyword: string, categoryId: string) => {
      const { data, error } = await supabase
        .from('category_rules')
        .upsert(
          { household_id: householdId, keyword, category_id: categoryId, source: 'manual', updated_at: new Date().toISOString() },
          { onConflict: 'household_id,keyword' },
        )
        .select()
        .single();
      if (error) throw toError(error);
      const saved = data as CategoryRule;
      setRules((list) => [...list.filter((r) => r.keyword !== saved.keyword), saved]);
    },
    [householdId],
  );

  const deleteRule = useCallback(
    async (keyword: string) => {
      const { error } = await supabase.from('category_rules').delete().eq('household_id', householdId).eq('keyword', keyword);
      if (error) throw toError(error);
      setRules((list) => list.filter((r) => r.keyword !== keyword));
    },
    [householdId],
  );

  const recordRuleHit = useCallback(
    (keyword: string) => {
      const rule = rulesRef.current.find((r) => r.keyword === keyword);
      if (!rule) return;
      const hits = rule.hits + 1;
      setRules((list) => list.map((r) => (r.keyword === keyword ? { ...r, hits } : r)));
      // Two people using the same rule at the same moment could count one hit instead of two.
      // Hits only break ties between rules, so that's harmless.
      void supabase.from('category_rules').update({ hits }).eq('household_id', householdId).eq('keyword', keyword).then(
        () => undefined,
        () => undefined,
      );
    },
    [householdId],
  );

  const rememberRule = useCallback((rule: CategoryRule) => {
    setRules((list) => [...list.filter((r) => r.keyword !== rule.keyword), rule]);
  }, []);

  return { categories, rules, addCategory, updateCategory, deleteCategory, saveRule, deleteRule, recordRuleHit, rememberRule };
}
