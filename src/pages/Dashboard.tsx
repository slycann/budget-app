import { useEffect, useRef, useState } from 'react';
import { DashboardView } from '../components/DashboardView';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { MembersSheet } from '../components/MembersSheet';
import { NotificationSettings } from '../components/NotificationSettings';
import { SettingsSheet } from '../components/SettingsSheet';
import { SignInSettings } from '../components/SignInSettings';
import { DashboardSkeleton } from '../components/Skeleton';
import { ToastStack } from '../components/ToastStack';
import { useBudget } from '../hooks/useBudget';
import { useCategories } from '../hooks/useCategories';
import { useToasts } from '../hooks/useToasts';
import { todayIn } from '../lib/dates';
import { othersAddedText, startDayChangedText } from '../lib/notifications';
import { periodNav } from '../lib/periods';
import { keepPushOn, turnPushOff } from '../lib/push';
import { supabase } from '../lib/supabase';
import type { BudgetPeriod, Household, Member } from '../lib/types';

interface Props {
  household: Household;
  members: Member[];
  userId: string;
}

// A failing refresh (spotty connection) gets one message per this long, not one per attempt.
const REFRESH_ERROR_EVERY_MS = 60_000;

/** This device only: your other devices stay signed in as usual. Its notifications stop too. */
async function signOut() {
  // Signing out shouldn't wait on a bad connection.
  await Promise.race([turnPushOff().catch(() => {}), new Promise((done) => setTimeout(done, 2000))]);
  await supabase.auth.signOut({ scope: 'local' });
}

/** Loads the household's budget, entries and categories and keeps them live. DashboardView draws them. */
export default function Dashboard({ household, members, userId }: Props) {
  const names = new Map(members.map((m) => [m.user_id, m.display_name]));
  const { toasts, push: pushToast, dismiss } = useToasts();
  // The period being looked at, if not the current one.
  const [selected, setSelected] = useState<BudgetPeriod | null>(null);
  const lastRefreshError = useRef(0);
  const budget = useBudget(household.id, {
    userId,
    view: selected,
    onOthersAdd: (entry) => pushToast(othersAddedText(names.get(entry.created_by), entry)),
    onRefreshError: () => {
      // Offline has its own banner.
      if (!navigator.onLine || Date.now() - lastRefreshError.current < REFRESH_ERROR_EVERY_MS) return;
      lastRefreshError.current = Date.now();
      pushToast("Couldn't get the latest changes. Showing what was loaded before.", 'error');
    },
  });
  const { categories, rules, ...categoryActions } = useCategories(household.id);
  const [sheet, setSheet] = useState<'members' | 'settings' | null>(null);

  useEffect(() => {
    // Nothing to show if this fails: it tries again the next time the app opens.
    keepPushOn(userId).catch(() => {});
  }, [userId]);

  if (!budget.current) {
    return budget.error ? (
      <FullScreenMessage title="Couldn't load your budget" action={{ label: 'Try again', onClick: () => void budget.reload() }}>
        {budget.error}
      </FullScreenMessage>
    ) : (
      <DashboardSkeleton />
    );
  }

  const current = budget.current;
  const nav = periodNav(budget.periods, current, selected);
  const today = todayIn(household.timezone);

  return (
    <DashboardView
      subtitle={household.name}
      headerActions={
        <>
          <button
            type="button"
            onClick={() => setSheet('members')}
            className="rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
            aria-label={`Members (${members.length})`}
            title="Members"
          >
            👥 {members.length}
          </button>
          <button
            type="button"
            onClick={() => setSheet('settings')}
            className="rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
            aria-label="Settings"
            title="Settings"
          >
            ⚙️
          </button>
        </>
      }
      current={current}
      nav={nav}
      onNavigate={(period) => setSelected(period && period.id !== current.id ? period : null)}
      loaded={budget.viewLoaded}
      onRetry={budget.viewFailed ? () => void budget.reload() : undefined}
      entries={budget.entries}
      today={today}
      names={names}
      categories={categories}
      rules={rules}
      budget={budget}
      categoryActions={categoryActions}
      toast={pushToast}
    >
      {sheet === 'members' && (
        <MembersSheet household={household} members={members} userId={userId} onClose={() => setSheet(null)} />
      )}
      {sheet === 'settings' && (
        <SettingsSheet
          period={nav.viewed}
          current={current}
          onSetStartDay={async (day) => {
            await budget.setPeriodStartDay(day);
            setSelected(null);
            setSheet(null);
            pushToast(startDayChangedText(day));
          }}
          entries={budget.entries}
          categories={categories}
          names={names}
          today={today}
          loadAll={budget.loadAllEntries}
          signIn={<SignInSettings />}
          notifications={<NotificationSettings userId={userId} />}
          onSignOut={() => void signOut()}
          onClose={() => setSheet(null)}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </DashboardView>
  );
}
