import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { DashboardSkeleton } from '../components/Skeleton';
import { useHousehold } from '../hooks/useHousehold';
import { isInstalled, SAVE_APP } from '../lib/install';
import { rememberPerson } from '../lib/people';
import Dashboard from './Dashboard';
import Onboarding from './Onboarding';
import SaveApp from './SaveApp';

export default function Home({ userId, email }: { userId: string; email: string }) {
  const [state, reload] = useHousehold(userId);
  const navigate = useNavigate();
  const justSetUp = (useLocation().state as Partial<typeof SAVE_APP> | null)?.saveApp === true;

  // Keep this device's sign-in list ("Who's using the budget?") up to date with the name others see.
  const myName = state.status === 'ready' ? state.members.find((m) => m.user_id === userId)?.display_name : undefined;
  useEffect(() => {
    if (email) rememberPerson({ userId, email, name: myName });
  }, [userId, email, myName]);

  switch (state.status) {
    case 'loading':
      return <DashboardSkeleton />;
    case 'error':
      return (
        <FullScreenMessage title="Couldn't load your budget" action={{ label: 'Try again', onClick: () => void reload() }}>
          {state.message}
        </FullScreenMessage>
      );
    case 'none':
      return (
        <Onboarding
          email={email}
          onCreated={() => {
            navigate('/', { replace: true, state: SAVE_APP });
            void reload();
          }}
        />
      );
    case 'ready':
      if (justSetUp && !isInstalled()) {
        return <SaveApp householdName={state.household.name} onDone={() => navigate('/', { replace: true })} />;
      }
      return <Dashboard household={state.household} members={state.members} userId={userId} />;
  }
}
