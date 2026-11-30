import { useState } from 'react';
import { EntryList } from '../components/EntryList';
import { MarkSpentSheet } from '../components/MarkSpentSheet';
import { PlannedList } from '../components/PlannedList';
import { QuickAdd } from '../components/QuickAdd';
import { SummaryCard } from '../components/SummaryCard';
import { VersionTag } from '../components/VersionTag';
import { plannedGroups } from '../lib/planned';
import { computeTotals, inPeriod } from '../lib/totals';
import type { Entry, EntryStatus } from '../lib/types';

// Dev-only page (/preview on the dev site and local server, never in production) that renders
// the dashboard pieces with made-up data, so UI changes can be checked without signing in.
// It never talks to the database.

const TODAY = '2026-12-07';
const PERIOD = { id: 'p', household_id: 'h', start_date: '2026-12-01', end_date: '2026-12-31', amount_cents: 200_000 };
const NAMES = new Map([
  ['a', 'Alex'],
  ['b', 'Blair'],
]);

let seq = 0;
function entry(status: EntryStatus, amount: number, date: string, note: string, by = 'a', planned: number | null = null): Entry {
  seq += 1;
  return {
    id: `preview-${seq}`,
    household_id: 'h',
    status,
    amount_cents: amount,
    planned_amount_cents: planned,
    note,
    date,
    category_id: null,
    category_source: null,
    created_by: by,
    created_at: `${date}T12:00:${String(seq).padStart(2, '0')}Z`,
    updated_at: `${date}T12:00:00Z`,
  };
}

const ENTRIES: Entry[] = [
  entry('spent', 6412, '2026-12-06', "Trader Joe's", 'b'),
  entry('spent', 575, '2026-12-06', 'Latte'),
  entry('spent', 9500, '2026-12-05', 'Dinner at Olive Garden', 'b', 12_000),
  entry('spent', -2500, '2026-12-04', 'Returned shoes'),
  entry('spent', 91_773, '2026-12-01', 'Rent share'),
  entry('planned', 12_000, '2026-12-14', 'Dinner with Sam & Jo'),
  entry('planned', 11_000, '2026-12-20', 'Concert tickets', 'b'),
  entry('planned', 4_500, '2026-12-03', 'Haircut'),
];

export default function Preview() {
  const [markingSpent, setMarkingSpent] = useState<Entry | null>(null);
  const totals = computeTotals(PERIOD, ENTRIES, TODAY);
  const { overdue, upcoming } = plannedGroups(ENTRIES, PERIOD, TODAY);
  const purchases = ENTRIES.filter((e) => e.status === 'spent' && inPeriod(e.date, PERIOD));
  const noop = async () => {};

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-16 pt-6">
      <header>
        <h1 className="text-xl font-semibold">December 2026</h1>
        <p className="text-sm text-stone-500">Preview with made-up data (today is Dec 7)</p>
      </header>
      <SummaryCard totals={totals} onSaveBudget={noop} />
      <QuickAdd today={TODAY} period={PERIOD} onAdd={noop} />
      <PlannedList overdue={overdue} upcoming={upcoming} names={NAMES} onMarkSpent={setMarkingSpent} onSelect={() => {}} />
      <EntryList entries={purchases} names={NAMES} today={TODAY} onSelect={() => {}} />
      <VersionTag />
      {markingSpent && (
        <MarkSpentSheet entry={markingSpent} today={TODAY} onConfirm={noop} onClose={() => setMarkingSpent(null)} />
      )}
    </div>
  );
}
