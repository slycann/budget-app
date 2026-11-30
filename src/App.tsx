import { Navigate, Route, Routes, useParams, useSearchParams } from 'react-router';
import { SessionProvider } from './auth/SessionProvider';
import { useSession } from './auth/sessionContext';
import { FullScreenMessage } from './components/FullScreenMessage';
import { isConfigured } from './lib/supabase';
import { appEnv } from './lib/version';
import Home from './pages/Home';
import Join from './pages/Join';
import Login from './pages/Login';
import NotConfigured from './pages/NotConfigured';
import Preview from './pages/Preview';

export default function App() {
  if (!isConfigured) return <NotConfigured />;

  return (
    <SessionProvider>
      <Routes>
        {appEnv !== 'production' && <Route path="/preview" element={<Preview />} />}
        <Route path="/join/:token" element={<JoinRoute />} />
        <Route path="*" element={<Gate />} />
      </Routes>
    </SessionProvider>
  );
}

/** Signed out → login. Signed in → the household (or onboarding if there isn't one yet). */
function Gate() {
  const { session, loading } = useSession();
  const [params] = useSearchParams();
  if (loading) return <FullScreenMessage>Loading…</FullScreenMessage>;

  // Sign-in links for invites land on /?invite=<token>; continue to the join page.
  // (This runs only after loading, so Supabase has already read the sign-in token from the URL.)
  const invite = params.get('invite');
  if (invite) return <Navigate to={`/join/${encodeURIComponent(invite)}`} replace />;

  if (!session) return <Login />;
  return <Home userId={session.user.id} email={session.user.email ?? ''} />;
}

/** /join/<token>: sign in first if needed, then show the invite. */
function JoinRoute() {
  const { token = '' } = useParams();
  const { session, loading } = useSession();
  if (loading) return <FullScreenMessage>Loading…</FullScreenMessage>;
  if (!session) return <Login inviteToken={token} />;
  return <Join token={token} userId={session.user.id} />;
}
