import { useState } from 'react';
import { DashboardView } from '../components/DashboardView';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { MembersSheet } from '../components/MembersSheet';
import { ToastStack } from '../components/ToastStack';
import { useBudget } from '../hooks/useBudget';
import { useCategories } from '../hooks/useCategories';
import { useToasts } from '../hooks/useToasts';
import { periodLabel, todayIn } from '../lib/dates';
import { othersAddedText } from '../lib/notifications';
import { supabase } from '../lib/supabase';
import type { Household, Member } from '../lib/types';

interface Props {
  household: Household;
  members: Member[];
  userId: string;
}

/** Loads the household's budget, entries and categories and keeps them live. DashboardView draws them. */
export default function Dashboard({ household, members, userId }: Props) {
  const names = new Map(members.map((m) => [m.user_id, m.display_name]));
  const { toasts, push: pushToast, dismiss } = useToasts();
  const budget = useBudget(household.id, {
    userId,
    onOthersAdd: (entry) => pushToast(othersAddedText(names.get(entry.created_by), entry)),
  });
  const { categories, rules, ...categoryActions } = useCategories(household.id);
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

  return (
    <DashboardView
      title={periodLabel(period.start_date, period.end_date)}
      subtitle={household.name}
      headerActions={
        <>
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
            // This device only: your other devices stay signed in (and locked) as usual.
            onClick={() => void supabase.auth.signOut({ scope: 'local' })}
            className="rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            Sign out
          </button>
        </>
      }
      period={period}
      entries={budget.entries}
      today={todayIn(household.timezone)}
      names={names}
      categories={categories}
      rules={rules}
      budget={budget}
      categoryActions={categoryActions}
      toast={pushToast}
    >
      {showMembers && (
        <MembersSheet household={household} members={members} userId={userId} onClose={() => setShowMembers(false)} />
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </DashboardView>
  );
}
