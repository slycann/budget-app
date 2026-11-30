import { useState } from 'react';
import { EntryEditor } from '../components/EntryEditor';
import { EntryList } from '../components/EntryList';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { MarkSpentSheet } from '../components/MarkSpentSheet';
import { MembersSheet } from '../components/MembersSheet';
import { PlannedList } from '../components/PlannedList';
import { QuickAdd } from '../components/QuickAdd';
import { SummaryCard } from '../components/SummaryCard';
import { ToastStack } from '../components/ToastStack';
import { VersionTag } from '../components/VersionTag';
import { useBudget } from '../hooks/useBudget';
import { useToasts } from '../hooks/useToasts';
import { periodLabel, todayIn } from '../lib/dates';
import { othersAddedText } from '../lib/notifications';
import { markSpentPatch, plannedGroups } from '../lib/planned';
import { supabase } from '../lib/supabase';
import { computeTotals, inPeriod } from '../lib/totals';
import type { Entry, Household, Member } from '../lib/types';

interface Props {
  household: Household;
  members: Member[];
  userId: string;
}

export default function Dashboard({ household, members, userId }: Props) {
  const names = new Map(members.map((m) => [m.user_id, m.display_name]));
  const { toasts, push: pushToast, dismiss } = useToasts();
  const budget = useBudget(household.id, {
    userId,
    onOthersAdd: (entry) => pushToast(othersAddedText(names.get(entry.created_by), entry)),
  });
  const [editing, setEditing] = useState<Entry | null>(null);
  const [markingSpent, setMarkingSpent] = useState<Entry | null>(null);
  const [showMembers, setShowMembers] = useState(false);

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
  const { overdue, upcoming } = plannedGroups(budget.entries, period, today);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-16 pt-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{periodLabel(period.start_date, period.end_date)}</h1>
          <p className="text-sm text-stone-500">{household.name}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowMembers(true)}
            className="rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
            aria-label={`Members (${members.length})`}
          >
            👥 {members.length}
          </button>
          <button
            type="button"
            onClick={() => void supabase.auth.signOut()}
            className="rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            Sign out
          </button>
        </div>
      </header>

      <SummaryCard totals={totals} onSaveBudget={budget.setBudgetAmount} />
      <QuickAdd today={today} period={period} onAdd={budget.addEntry} />
      <PlannedList overdue={overdue} upcoming={upcoming} names={names} onMarkSpent={setMarkingSpent} onSelect={setEditing} />
      <EntryList entries={purchases} names={names} today={today} onSelect={setEditing} />
      <VersionTag />

      {editing && (
        <EntryEditor
          entry={editing}
          period={period}
          onSave={(patch) => budget.updateEntry(editing.id, patch)}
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
      {showMembers && (
        <MembersSheet household={household} members={members} userId={userId} onClose={() => setShowMembers(false)} />
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
