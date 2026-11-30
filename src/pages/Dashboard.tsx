import { useState } from 'react';
import { EntryEditor } from '../components/EntryEditor';
import { EntryList } from '../components/EntryList';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { QuickAdd } from '../components/QuickAdd';
import { SummaryCard } from '../components/SummaryCard';
import { useBudget } from '../hooks/useBudget';
import { periodLabel, todayIn } from '../lib/dates';
import { supabase } from '../lib/supabase';
import { computeTotals, inPeriod } from '../lib/totals';
import type { Entry, Household, Member } from '../lib/types';

interface Props {
  household: Household;
  members: Member[];
}

export default function Dashboard({ household, members }: Props) {
  const budget = useBudget(household.id);
  const [editing, setEditing] = useState<Entry | null>(null);

  if (!budget.period) {
    return budget.error ? (
      <FullScreenMessage title="Couldn't load your budget" action={{ label: 'Try again', onClick: () => void budget.reload() }}>
        {budget.error}
      </FullScreenMessage>
    ) : (
      <FullScreenMessage>Loading…</FullScreenMessage>
    );
  }

  const period = budget.period;
  const today = todayIn(household.timezone);
  const totals = computeTotals(period, budget.entries, today);
  const purchases = budget.entries.filter((e) => e.status === 'spent' && inPeriod(e.date, period));
  const names = new Map(members.map((m) => [m.user_id, m.display_name]));

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-16 pt-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{periodLabel(period.start_date, period.end_date)}</h1>
          <p className="text-sm text-stone-500">{household.name}</p>
        </div>
        <button
          type="button"
          onClick={() => void supabase.auth.signOut()}
          className="text-sm text-stone-500 hover:text-stone-800"
        >
          Sign out
        </button>
      </header>

      <SummaryCard totals={totals} onSaveBudget={budget.setBudgetAmount} />
      <QuickAdd today={today} period={period} onAdd={budget.addEntry} />
      <EntryList entries={purchases} names={names} today={today} onSelect={setEditing} />

      {editing && (
        <EntryEditor
          entry={editing}
          period={period}
          onSave={(patch) => budget.updateEntry(editing.id, patch)}
          onDelete={() => budget.deleteEntry(editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
