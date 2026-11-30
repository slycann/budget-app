import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { CategoryActions } from '../hooks/useCategories';
import { categoryBreakdown, categoryKey, categoryText, UNCATEGORIZED } from '../lib/categories';
import { categorize, type Suggestion } from '../lib/categorize';
import { markSpentPatch, plannedGroups } from '../lib/planned';
import { computeTotals, inPeriod } from '../lib/totals';
import type {
  AiCategorizeResult,
  BudgetPeriod,
  Category,
  CategoryRule,
  CategorySource,
  Entry,
  EntryPatch,
  NewEntry,
} from '../lib/types';
import { CategoriesSheet } from './CategoriesSheet';
import { CategoryBreakdown } from './CategoryBreakdown';
import { EntryEditor } from './EntryEditor';
import { EntryList } from './EntryList';
import { MarkSpentSheet } from './MarkSpentSheet';
import { PlannedList } from './PlannedList';
import { QuickAdd } from './QuickAdd';
import { RulePrompt } from './RulePrompt';
import { SummaryCard } from './SummaryCard';
import { VersionTag } from './VersionTag';

/** What the dashboard can do with entries and the budget. The preview page has an in-memory version. */
export interface BudgetActions {
  addEntry: (entry: NewEntry) => Promise<Entry>;
  /** Asks the AI step (Claude) to categorize an entry nothing else recognized. */
  categorizeWithAi: (id: string) => Promise<AiCategorizeResult>;
  updateEntry: (id: string, patch: EntryPatch) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  setBudgetAmount: (cents: number) => Promise<void>;
}

interface Props {
  title: string;
  subtitle: string;
  /** Extra header buttons (members, sign out). */
  headerActions?: ReactNode;
  period: BudgetPeriod;
  entries: Entry[];
  today: string;
  names: Map<string, string>;
  categories: Category[];
  rules: CategoryRule[];
  budget: BudgetActions;
  categoryActions: CategoryActions;
  toast: (text: string) => void;
  /** Rendered at the end: sheets and toasts owned by the parent. */
  children?: ReactNode;
}

/**
 * The dashboard itself, with no data loading: the real Dashboard feeds it from Supabase, and the
 * dev-only /preview page feeds it made-up data kept in memory.
 */
export function DashboardView({
  title,
  subtitle,
  headerActions,
  period,
  entries,
  today,
  names,
  categories,
  rules,
  budget,
  categoryActions,
  toast,
  children,
}: Props) {
  const [editing, setEditing] = useState<Entry | null>(null);
  const [markingSpent, setMarkingSpent] = useState<Entry | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  const [rulePrompt, setRulePrompt] = useState<{ note: string; categoryId: string } | null>(null);
  const [chosenFilter, setFilter] = useState<string | null>(null);
  // Entries waiting on the AI step, shown as "Sorting…".
  const [sorting, setSorting] = useState<ReadonlySet<string>>(() => new Set());

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  // If someone deletes the category being shown, go back to showing everything.
  const filter = chosenFilter && chosenFilter !== UNCATEGORIZED && !byId.has(chosenFilter) ? null : chosenFilter;
  const suggest = useCallback((note: string) => categorize(note, rules, categories), [rules, categories]);

  const totals = computeTotals(period, entries, today);
  const { overdue, upcoming } = plannedGroups(entries, period, today);
  const breakdown = categoryBreakdown(entries, period, byId);
  const purchases = entries.filter(
    (e) => e.status === 'spent' && inPeriod(e.date, period) && (filter === null || categoryKey(e, byId) === filter),
  );
  const filterCategory = filter ? byId.get(filter) : undefined;
  const promptCategory = rulePrompt ? byId.get(rulePrompt.categoryId) : undefined;

  /**
   * After a save: count a use of the rule that picked the category, or, if someone picked a
   * category the app wouldn't have, offer to remember it.
   */
  function learn(note: string, categoryId: string | null, source: CategorySource | null, suggestion: Suggestion | null) {
    if (source === 'rule' && suggestion?.source === 'rule' && suggestion.categoryId === categoryId) {
      categoryActions.recordRuleHit(suggestion.keyword);
    }
    if (source === 'manual' && categoryId && categoryId !== suggestion?.categoryId) {
      setRulePrompt({ note, categoryId });
    }
  }

  async function addEntry(entry: NewEntry, suggestion: Suggestion | null, askAi: boolean) {
    const created = await budget.addEntry(entry);
    learn(entry.note, entry.category_id, entry.category_source, suggestion);
    if (askAi) void sortWithAi(created.id);
  }

  /**
   * The AI step: runs after the entry is saved, so adding never waits on it. If it fails (no API
   * key yet, daily limit, network), the entry just stays without a category for someone to pick.
   */
  async function sortWithAi(id: string) {
    setSorting((ids) => new Set(ids).add(id));
    try {
      const { rule } = await budget.categorizeWithAi(id);
      if (rule) categoryActions.rememberRule(rule);
    } catch (e) {
      console.warn('Automatic category failed:', e instanceof Error ? e.message : e);
    } finally {
      setSorting((ids) => {
        const next = new Set(ids);
        next.delete(id);
        return next;
      });
    }
  }

  async function saveRule(keyword: string, category: Category) {
    await categoryActions.saveRule(keyword, category.id);
    setRulePrompt(null);
    toast(`Saved: notes with “${keyword}” will go to ${category.name}`);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-16 pt-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-sm text-stone-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowCategories(true)}
            className="rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
            aria-label="Categories and rules"
            title="Categories and rules"
          >
            🏷️
          </button>
          {headerActions}
        </div>
      </header>

      <SummaryCard totals={totals} onSaveBudget={budget.setBudgetAmount} />
      <QuickAdd today={today} period={period} categories={categories} suggest={suggest} onAdd={addEntry} />
      {rulePrompt && promptCategory && (
        <RulePrompt
          // A new correction replaces the old prompt, phrase and all.
          key={`${rulePrompt.note}|${rulePrompt.categoryId}`}
          note={rulePrompt.note}
          category={promptCategory}
          onSave={(keyword) => saveRule(keyword, promptCategory)}
          onDismiss={() => setRulePrompt(null)}
        />
      )}
      <PlannedList
        overdue={overdue}
        upcoming={upcoming}
        names={names}
        categories={byId}
        sorting={sorting}
        onMarkSpent={setMarkingSpent}
        onSelect={setEditing}
      />
      <CategoryBreakdown rows={breakdown} categories={byId} selected={filter} onSelect={setFilter} />
      {filter !== null && (
        <div className="-mb-2 flex items-center justify-between gap-2 px-1 text-sm">
          <span className="truncate text-stone-600">
            Purchases in <span className="font-medium">{filterCategory ? categoryText(filterCategory) : 'No category'}</span>
          </span>
          <button
            type="button"
            onClick={() => setFilter(null)}
            className="shrink-0 rounded-lg px-2 py-1 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            Show all
          </button>
        </div>
      )}
      <EntryList
        entries={purchases}
        names={names}
        categories={byId}
        sorting={sorting}
        today={today}
        onSelect={setEditing}
        emptyText={filter !== null ? 'No purchases in this category yet this period.' : undefined}
      />
      <VersionTag />

      {editing && (
        <EntryEditor
          entry={editing}
          period={period}
          categories={categories}
          suggest={suggest}
          onSave={async (patch, suggestion) => {
            await budget.updateEntry(editing.id, patch);
            if ('category_id' in patch) {
              learn(patch.note ?? editing.note, patch.category_id ?? null, patch.category_source ?? null, suggestion);
            }
          }}
          onDelete={() => budget.deleteEntry(editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
      {markingSpent && (
        <MarkSpentSheet
          entry={markingSpent}
          today={today}
          onConfirm={(cents, date) => budget.updateEntry(markingSpent.id, markSpentPatch(markingSpent, cents, date))}
          onClose={() => setMarkingSpent(null)}
        />
      )}
      {showCategories && (
        <CategoriesSheet
          categories={categories}
          rules={rules}
          actions={categoryActions}
          onClose={() => setShowCategories(false)}
        />
      )}
      {children}
    </div>
  );
}
