import { useEffect } from 'react';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { DashboardSkeleton } from '../components/Skeleton';
import { useHousehold } from '../hooks/useHousehold';
import { rememberPerson } from '../lib/people';
import Dashboard from './Dashboard';
import Onboarding from './Onboarding';

export default function Home({ userId, email }: { userId: string; email: string }) {
  const [state, reload] = useHousehold(userId);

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
      return <Onboarding email={email} onCreated={() => void reload()} />;
    case 'ready':
      return <Dashboard household={state.household} members={state.members} userId={userId} />;
  }
}
