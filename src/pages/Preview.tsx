import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { DashboardView, type BudgetActions } from '../components/DashboardView';
import { NotificationSection } from '../components/NotificationSettings';
import { SettingsSheet } from '../components/SettingsSheet';
import { ToastStack } from '../components/ToastStack';
import type { CategoryActions } from '../hooks/useCategories';
import { useToasts } from '../hooks/useToasts';
import { categoryNameError, DEFAULT_CATEGORIES, nextCategoryColor, sortCategories } from '../lib/categories';
import { categorize, normalizeNote } from '../lib/categorize';
import { removeById, sortEntries, upsertById } from '../lib/entryList';
import { addDays } from '../lib/dates';
import { NO_LABELS } from '../lib/labels';
import { startDayChangedText } from '../lib/notifications';
import { isSaved, periodNav, planStartDay, upsertPeriod } from '../lib/periods';
import type { BudgetPeriod, Category, CategoryRule, Entry, EntryStatus } from '../lib/types';

// Dev-only page (/preview on the dev site and local server, never in production) that renders
// the real dashboard with made-up data kept in memory, so UI changes can be tried without
// signing in. It never talks to the database; reloading the page starts over.

// Open with ?loading to see the loading placeholders instead.
const TODAY = '2026-12-07';
const CURRENT_ID = 'p-dec';
const PERIODS: BudgetPeriod[] = [
  { id: 'p-oct', household_id: 'h', start_date: '2026-10-01', end_date: '2026-10-31', amount_cents: 180_000 },
  { id: 'p-nov', household_id: 'h', start_date: '2026-11-01', end_date: '2026-11-30', amount_cents: 190_000 },
  { id: CURRENT_ID, household_id: 'h', start_date: '2026-12-01', end_date: '2026-12-31', amount_cents: 200_000 },
];
const NAMES = new Map([
  ['a', 'Alex'],
  ['b', 'Blair'],
]);
const CATEGORIES: Category[] = sortCategories(
  DEFAULT_CATEGORIES.map((c, i) => ({ id: `cat-${i + 1}`, household_id: 'h', archived: false, ...c })),
);

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

// Stand-in for the AI step (the real one asks Claude): a few words it "knows", else Other.
const FAKE_AI: Record<string, string> = { yarn: 'Shopping', michaels: 'Shopping', party: 'Entertainment', mia: 'Gifts' };

function entry(status: EntryStatus, amount: number, date: string, note: string, by = 'a', planned: number | null = null): Entry {
  const suggestion = categorize(note, [], CATEGORIES);
  const id = nextId('preview');
  return {
    id,
    household_id: 'h',
    status,
    amount_cents: amount,
    planned_amount_cents: planned,
    note,
    date,
    category_id: suggestion?.categoryId ?? null,
    category_source: suggestion?.source ?? null,
    ...NO_LABELS,
    created_by: by,
    created_at: `${date}T12:00:${String(seq).padStart(2, '0')}Z`,
    updated_at: `${date}T12:00:00Z`,
  };
}

const ENTRIES: Entry[] = sortEntries([
  entry('spent', 6412, '2026-12-06', "Trader Joe's", 'b'),
  entry('spent', 575, '2026-12-06', 'Starbucks latte'),
  { ...entry('spent', 3_800, '2026-12-06', 'Scarf for Mom'), is_gift: true },
  entry('spent', 9500, '2026-12-05', 'Dinner with the Kims', 'b', 12_000),
  entry('spent', 2_000, '2026-12-05', 'Venmo Alex for tickets', 'b'),
  { ...entry('spent', 2_650, '2026-12-05', 'Souvenirs from the airport shop for everyone', 'b'), is_gift: true, is_travel: true },
  entry('spent', -2500, '2026-12-04', 'Returned shoes'),
  entry('spent', 4_210, '2026-12-03', 'Shell gas'),
  entry('spent', 91_773, '2026-12-01', 'Rent share'),
  entry('planned', 12_000, '2026-12-14', 'Dinner with Sam & Jo'),
  entry('planned', 11_000, '2026-12-20', 'Concert tickets', 'b'),
  entry('planned', 4_500, '2026-12-03', 'Haircut'),
  // Next month and earlier months, for the ‹ › period switcher.
  { ...entry('planned', 38_000, '2027-01-16', 'Ski trip', 'b'), is_travel: true },
  entry('spent', 91_773, '2026-11-01', 'Rent share'),
  entry('spent', 15_480, '2026-11-26', 'Thanksgiving groceries', 'b'),
  entry('spent', 6_200, '2026-11-14', 'Chipotle'),
  entry('spent', 3_890, '2026-11-09', 'Shell gas'),
  entry('spent', 91_773, '2026-10-01', 'Rent share'),
  entry('spent', 72_500, '2026-10-18', 'Flight to Denver', 'b'),
  entry('spent', 21_000, '2026-10-24', 'Costco run'),
]);

export default function Preview() {
  const [params] = useSearchParams();
  const [periods, setPeriods] = useState(PERIODS);
  const [currentId, setCurrentId] = useState(CURRENT_ID);
  const [selected, setSelected] = useState<BudgetPeriod | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [entries, setEntries] = useState(ENTRIES);
  const [categories, setCategories] = useState(CATEGORIES);
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const { toasts, push, dismiss } = useToasts();
  const now = () => new Date().toISOString();
  // The fake AI step runs after a delay, so it reads the latest entries and categories from here.
  const latest = useRef({ entries, categories });
  useEffect(() => {
    latest.current = { entries, categories };
  });

  const budget: BudgetActions = {
    addEntry: async (input) => {
      const created: Entry = {
        ...input,
        id: nextId('preview'),
        household_id: 'h',
        planned_amount_cents: null,
        created_by: 'a',
        created_at: now(),
        updated_at: now(),
      };
      setEntries((list) => upsertById(list, created));
      return created;
    },
    categorizeWithAi: async (id) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const entry = latest.current.entries.find((e) => e.id === id);
      if (!entry || entry.category_id) return { entry: null, rule: null };
      const word = normalizeNote(entry.note).split(' ').find((w) => w in FAKE_AI);
      const name = word ? FAKE_AI[word] : 'Other';
      const category = latest.current.categories.find((c) => c.name === name && !c.archived);
      if (!category) return { entry: null, rule: null };
      const updated: Entry = { ...entry, category_id: category.id, category_source: 'ai', updated_at: now() };
      setEntries((list) => upsertById(list, updated));
      const rule: CategoryRule | null = word
        ? { household_id: 'h', keyword: word, category_id: category.id, source: 'ai', hits: 0, updated_at: now() }
        : null;
      return { entry: updated, rule };
    },
    updateEntry: async (id, patch) => {
      const current = entries.find((e) => e.id === id);
      if (!current) throw new Error('This entry was deleted.');
      setEntries((list) => upsertById(list, { ...current, ...patch, updated_at: now() }));
    },
    deleteEntry: async (id) => setEntries((list) => removeById(list, id)),
    setBudgetAmount: async (period, amount_cents) =>
      setPeriods((list) => upsertPeriod(list, { ...period, id: isSaved(period) ? period.id : nextId('p'), amount_cents })),
  };

  const categoryActions: CategoryActions = {
    addCategory: async (name, icon) => {
      const problem = categoryNameError(name, categories);
      if (problem) throw new Error(problem);
      const created: Category = {
        id: nextId('cat'),
        household_id: 'h',
        name: name.trim(),
        icon,
        color: nextCategoryColor(categories),
        archived: false,
      };
      setCategories((list) => sortCategories([...list, created]));
    },
    updateCategory: async (id, patch) => {
      const problem = patch.name !== undefined ? categoryNameError(patch.name, categories, id) : null;
      if (problem) throw new Error(problem);
      setCategories((list) => sortCategories(list.map((c) => (c.id === id ? { ...c, ...patch } : c))));
    },
    deleteCategory: async (id) => {
      // Same as the database: entries lose the category, and its rules go away.
      setCategories((list) => list.filter((c) => c.id !== id));
      setRules((list) => list.filter((r) => r.category_id !== id));
      setEntries((list) => list.map((e) => (e.category_id === id ? { ...e, category_id: null } : e)));
    },
    saveRule: async (keyword, categoryId) => {
      setRules((list) => {
        const hits = list.find((r) => r.keyword === keyword)?.hits ?? 0;
        const saved: CategoryRule = { household_id: 'h', keyword, category_id: categoryId, source: 'manual', hits, updated_at: now() };
        return [...list.filter((r) => r.keyword !== keyword), saved];
      });
    },
    deleteRule: async (keyword) => setRules((list) => list.filter((r) => r.keyword !== keyword)),
    recordRuleHit: (keyword) => setRules((list) => list.map((r) => (r.keyword === keyword ? { ...r, hits: r.hits + 1 } : r))),
    rememberRule: (rule) => setRules((list) => [...list.filter((r) => r.keyword !== rule.keyword), rule]),
  };

  const current = periods.find((p) => p.id === currentId) ?? PERIODS[2];
  const nav = periodNav(periods, current, selected);

  // Same as set_period_start_day in the database.
  async function setStartDay(day: number) {
    const plan = planStartDay(current, TODAY, day);
    if (plan.unchanged) return;
    const later = periods.filter((p) => p.start_date > current.end_date);
    const kept = periods.filter((p) => p.start_date <= current.end_date && p.id !== current.id);
    const next = later.length ? [{ ...later[0], id: nextId('p'), ...plan.next }] : [];
    const moved = plan.closed
      ? [{ ...current, end_date: addDays(plan.current.start_date, -1) }, { ...current, id: nextId('p'), ...plan.current }]
      : [{ ...current, ...plan.current }];
    setPeriods([...kept, ...moved, ...next].sort((a, b) => a.start_date.localeCompare(b.start_date)));
    setCurrentId(moved[moved.length - 1].id);
    setSelected(null);
    setShowSettings(false);
    push(startDayChangedText(day));
  }

  return (
    <DashboardView
      subtitle="Preview with made-up data (today is Dec 7). Changes stay on this page until you reload."
      headerActions={
        <button
          type="button"
          onClick={() => setShowSettings(true)}
          className="rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
          aria-label="Settings"
          title="Settings"
        >
          ⚙️
        </button>
      }
      current={current}
      nav={nav}
      onNavigate={(period) => setSelected(period && period.id !== current.id ? period : null)}
      loaded={!params.has('loading')}
      entries={entries}
      today={TODAY}
      names={NAMES}
      categories={categories}
      rules={rules}
      budget={budget}
      categoryActions={categoryActions}
      toast={push}
    >
      {showSettings && (
        <SettingsSheet
          period={nav.viewed}
          current={current}
          onSetStartDay={setStartDay}
          entries={entries}
          categories={categories}
          names={NAMES}
          today={TODAY}
          loadAll={async () => entries}
          notifications={<PreviewNotifications />}
          onClose={() => setShowSettings(false)}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </DashboardView>
  );
}

/** Looks like the real setting, but never asks the browser for anything. */
function PreviewNotifications() {
  const [on, setOn] = useState(false);
  return (
    <NotificationSection
      push={{
        status: on ? 'on' : 'off',
        turnOn: async () => setOn(true),
        turnOff: async () => setOn(false),
        sendTest: async () => {},
      }}
    />
  );
}
