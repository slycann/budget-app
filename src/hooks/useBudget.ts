import { useCallback, useEffect, useRef, useState } from 'react';
import { removeById, sortEntries, upsertById } from '../lib/entryList';
import { supabase, toError } from '../lib/supabase';
import type { AiCategorizeResult, BudgetPeriod, Entry, EntryPatch, NewEntry } from '../lib/types';

interface Options {
  /** The signed-in user, so their own inserts don't count as "someone else added…". */
  userId: string;
  /** Called when another member adds an entry. */
  onOthersAdd?: (entry: Entry) => void;
}

/**
 * The current budget period and its entries, kept live with Supabase Realtime.
 * Changes made on this device are applied as soon as the database confirms them; changes from
 * other members arrive as realtime events. Both go through upsertById, so echoes never duplicate.
 */
export function useBudget(householdId: string, { userId, onOthersAdd }: Options) {
  const [period, setPeriod] = useState<BudgetPeriod | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Kept in refs so changing them never tears down the realtime subscription.
  const userIdRef = useRef(userId);
  const onOthersAddRef = useRef(onOthersAdd);
  useEffect(() => {
    userIdRef.current = userId;
    onOthersAddRef.current = onOthersAdd;
  });

  const load = useCallback(async () => {
    // Creates this month's period on the first visit of a new month.
    const current = await supabase.rpc('ensure_current_period', { p_household: householdId });
    if (current.error) {
      setError(current.error.message);
      return;
    }
    const p = current.data as BudgetPeriod;
    // Everything in this period, plus planned costs from earlier periods that never got
    // resolved, so they show up under "Did these happen?" instead of silently disappearing.
    const rows = await supabase
      .from('entries')
      .select('*')
      .eq('household_id', householdId)
      .or(`and(date.gte.${p.start_date},date.lte.${p.end_date}),and(status.eq.planned,date.lt.${p.start_date})`);
    if (rows.error) {
      setError(rows.error.message);
      return;
    }
    setPeriod(p);
    setEntries(sortEntries(rows.data as Entry[]));
    setError(null);
  }, [householdId]);

  useEffect(() => {
    // load() only sets state after awaiting the network, never synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void load();

    // A unique topic per effect run avoids clashing with a channel that is still closing
    // (React StrictMode mounts effects twice in development).
    const topic = `household:${householdId}:${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(topic)
      .on<Entry>(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'entries', filter: `household_id=eq.${householdId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setEntries((list) => removeById(list, payload.old.id));
            return;
          }
          setEntries((list) => upsertById(list, payload.new));
          if (payload.eventType === 'INSERT' && payload.new.created_by !== userIdRef.current) {
            onOthersAddRef.current?.(payload.new);
          }
        },
      )
      // Supabase can't filter delete events by household, and they carry only the row id.
      // Removing an id we don't have is a no-op, so listening to all of them is safe.
      .on<Entry>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'entries' }, (payload) => {
        setEntries((list) => removeById(list, payload.old.id));
      })
      .on<BudgetPeriod>(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'budget_periods', filter: `household_id=eq.${householdId}` },
        (payload) => setPeriod((current) => (current?.id === payload.new.id ? payload.new : current)),
      )
      .subscribe((status) => {
        // Refetch whenever the subscription (re)connects, so nothing that happened while
        // disconnected is missed.
        if (status === 'SUBSCRIBED') void load();
      });

    // Phones suspend background tabs; catch up when the app comes back into view.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [householdId, load]);

  const addEntry = useCallback(
    async (input: NewEntry): Promise<Entry> => {
      const { data, error } = await supabase
        .from('entries')
        .insert({ household_id: householdId, ...input })
        .select()
        .single();
      if (error) throw toError(error);
      const created = data as Entry;
      setEntries((list) => upsertById(list, created));
      return created;
    },
    [householdId],
  );

  /**
   * Asks the categorize Edge Function (Claude) to pick a category for an entry nothing else
   * recognized. The change also arrives through Realtime; applying it here just makes it show
   * up without waiting for that.
   */
  const categorizeWithAi = useCallback(async (id: string): Promise<AiCategorizeResult> => {
    const { data, error } = await supabase.functions.invoke<AiCategorizeResult>('categorize', { body: { entry_id: id } });
    if (error) throw toError(error);
    const entry = data?.entry ?? null;
    if (entry) setEntries((list) => upsertById(list, entry));
    return { entry, rule: data?.rule ?? null };
  }, []);

  const updateEntry = useCallback(async (id: string, patch: EntryPatch) => {
    const { data, error } = await supabase.from('entries').update(patch).eq('id', id).select().maybeSingle();
    if (error) throw toError(error);
    if (!data) throw new Error('This entry was deleted by someone else.');
    setEntries((list) => upsertById(list, data as Entry));
  }, []);

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase.from('entries').delete().eq('id', id);
    if (error) throw toError(error);
    setEntries((list) => removeById(list, id));
  }, []);

  const setBudgetAmount = useCallback(
    async (amount_cents: number) => {
      if (!period) return;
      const { data, error } = await supabase
        .from('budget_periods')
        .update({ amount_cents })
        .eq('id', period.id)
        .select()
        .single();
      if (error) throw toError(error);
      setPeriod(data as BudgetPeriod);
    },
    [period],
  );

  return { period, entries, error, reload: load, addEntry, categorizeWithAi, updateEntry, deleteEntry, setBudgetAmount };
}
