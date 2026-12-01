import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CategoryActions } from '../hooks/useCategories';
import { categoryBreakdown, categoryKey, categoryText, UNCATEGORIZED } from '../lib/categories';
import { categorize, type Suggestion } from '../lib/categorize';
import { formatShortDate, periodLabel } from '../lib/dates';
import { isSaved, type PeriodNav } from '../lib/periods';
import { markSpentPatch, plannedGroups } from '../lib/planned';
import { computeTotals, inPeriod } from '../lib/totals';
import { secondaryButton } from '../lib/ui';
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
import { PeriodSwitcher } from './PeriodSwitcher';
import { PlannedList } from './PlannedList';
import { QuickAdd } from './QuickAdd';
import { RulePrompt } from './RulePrompt';
import { PeriodSkeleton } from './Skeleton';
import { SummaryCard } from './SummaryCard';
import { VersionTag } from './VersionTag';

/** What the dashboard can do with entries and the budget. The preview page has an in-memory version. */
export interface BudgetActions {
  addEntry: (entry: NewEntry) => Promise<Entry>;
  /** Asks the AI step (Claude) to categorize an entry nothing else recognized. */
  categorizeWithAi: (id: string) => Promise<AiCategorizeResult>;
  updateEntry: (id: string, patch: EntryPatch) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  /** Saving next month's budget before anyone has saved that period creates it. */
  setBudgetAmount: (period: BudgetPeriod, cents: number) => Promise<void>;
}

interface Props {
  subtitle: string;
  /** Extra header buttons (members, settings). */
  headerActions?: ReactNode;
  /** Today's period. */
  current: BudgetPeriod;
  /** The period on screen and its neighbours (lib/periods.ts → periodNav). */
  nav: PeriodNav;
  /** null = back to the current period. */
  onNavigate: (period: BudgetPeriod | null) => void;
  /** False while the entries for the period on screen are still loading. */
  loaded?: boolean;
  /** Set when loading the period on screen failed: shows "Try again" instead of placeholders. */
  onRetry?: () => void;
  entries: Entry[];
  today: string;
  names: Map<string, string>;
  categories: Category[];
  rules: CategoryRule[];
  budget: BudgetActions;
  categoryActions: CategoryActions;
  toast: (text: string, kind?: 'info' | 'error') => void;
  /** Rendered at the end: sheets and toasts owned by the parent. */
  children?: ReactNode;
}

/**
 * The dashboard itself, with no data loading: the real Dashboard feeds it from Supabase, and the
 * dev-only /preview page feeds it made-up data kept in memory.
 */
export function DashboardView({
  subtitle,
  headerActions,
  current,
  nav,
  onNavigate,
  loaded = true,
  onRetry,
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
  const toldAboutAiLimit = useRef(false);

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  // If someone deletes the category being shown, go back to showing everything.
  const filter = chosenFilter && chosenFilter !== UNCATEGORIZED && !byId.has(chosenFilter) ? null : chosenFilter;
  const suggest = useCallback((note: string) => categorize(note, rules, categories), [rules, categories]);

  const period = nav.viewed;
  const kind = nav.kind;
  const totals = computeTotals(period, entries, today);
  // Planned costs left over from earlier periods show up under the current one only.
  const { overdue, upcoming } = plannedGroups(entries, period, today, kind === 'current');
  const breakdown = categoryBreakdown(entries, period, byId);
  const purchases = entries.filter(
    (e) => e.status === 'spent' && inPeriod(e.date, period) && (filter === null || categoryKey(e, byId) === filter),
  );
  const filterCategory = filter ? byId.get(filter) : undefined;
  const promptCategory = rulePrompt ? byId.get(rulePrompt.categoryId) : undefined;
  const emptyText =
    filter !== null
      ? 'No purchases in this category in this period.'
      : kind === 'past'
        ? 'Nothing was spent in this period.'
        : kind === 'future'
          ? `Nothing spent yet. This period starts ${formatShortDate(period.start_date)}.`
          : undefined;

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
      // The daily limit is worth saying once. Other failures (no API key yet, network) aren't:
      // the entry just shows without a category.
      if (e instanceof Error && e.name === 'AiLimitError') {
        if (!toldAboutAiLimit.current) toast(e.message);
        toldAboutAiLimit.current = true;
      } else {
        console.warn('Automatic category failed:', e instanceof Error ? e.message : e);
      }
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
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 pt-[max(1.25rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(4rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <header className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm font-medium text-stone-500">{subtitle}</p>
        <div className="flex shrink-0 items-center gap-1">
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
      <PeriodSwitcher {...nav} current={current} onNavigate={onNavigate} />

      {!loaded && onRetry ? (
        <div className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-600">
          <p>Couldn't load {periodLabel(period.start_date, period.end_date)}.</p>
          <button type="button" onClick={onRetry} className={`${secondaryButton} mt-3`}>
            Try again
          </button>
        </div>
      ) : !loaded ? (
        <PeriodSkeleton />
      ) : (
        <>
          <SummaryCard
            totals={totals}
            kind={kind}
            budgetNote={
              isSaved(period) ? undefined : `Same as ${periodLabel(current.start_date, current.end_date)} until someone changes it.`
            }
            onSaveBudget={(cents) => budget.setBudgetAmount(period, cents)}
          />
          {kind !== 'past' && (
            <QuickAdd
              // A fresh form per period, so the default date matches the period on screen.
              key={period.start_date}
              today={today}
              period={period}
              categories={categories}
              suggest={suggest}
              onAdd={addEntry}
              plannedOnly={kind === 'future'}
            />
          )}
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
            emptyText={emptyText}
          />
        </>
      )}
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
