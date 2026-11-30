import { FullScreenMessage } from '../components/FullScreenMessage';
import { useHousehold } from '../hooks/useHousehold';
import Dashboard from './Dashboard';
import Onboarding from './Onboarding';

export default function Home({ userId, email }: { userId: string; email: string }) {
  const [state, reload] = useHousehold(userId);

  switch (state.status) {
    case 'loading':
      return <FullScreenMessage>Loading…</FullScreenMessage>;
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
