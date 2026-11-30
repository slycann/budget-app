import { Route, Routes } from 'react-router';
import { SessionProvider } from './auth/SessionProvider';
import { useSession } from './auth/sessionContext';
import { FullScreenMessage } from './components/FullScreenMessage';
import { isConfigured } from './lib/supabase';
import Home from './pages/Home';
import Login from './pages/Login';
import NotConfigured from './pages/NotConfigured';

export default function App() {
  if (!isConfigured) return <NotConfigured />;

  return (
    <SessionProvider>
      <Routes>
        <Route path="*" element={<Gate />} />
      </Routes>
    </SessionProvider>
  );
}

/** Signed out → login. Signed in → the household (or onboarding if there isn't one yet). */
function Gate() {
  const { session, loading } = useSession();
  if (loading) return <FullScreenMessage>Loading…</FullScreenMessage>;
  if (!session) return <Login />;
  return <Home userId={session.user.id} email={session.user.email ?? ''} />;
}
