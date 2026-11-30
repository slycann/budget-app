import { Navigate, Route, Routes, useParams, useSearchParams } from 'react-router';
import { AuthScreen } from './auth/AuthScreens';
import { SessionProvider } from './auth/SessionProvider';
import { useSession } from './auth/sessionContext';
import { FullScreenMessage } from './components/FullScreenMessage';
import { isConfigured } from './lib/supabase';
import { appEnv } from './lib/version';
import Home from './pages/Home';
import Join from './pages/Join';
import NotConfigured from './pages/NotConfigured';
import Preview from './pages/Preview';
import SignInPreview from './pages/SignInPreview';

export default function App() {
  if (!isConfigured) return <NotConfigured />;

  return (
    <SessionProvider>
      <Routes>
        {appEnv !== 'production' && <Route path="/preview" element={<Preview />} />}
        {appEnv !== 'production' && <Route path="/preview/sign-in" element={<SignInPreview />} />}
        <Route path="/join/:token" element={<JoinRoute />} />
        <Route path="*" element={<Gate />} />
      </Routes>
    </SessionProvider>
  );
}

/** Signed out → sign in. Locked → Face ID or PIN. Open → the household (or onboarding). */
function Gate() {
  const { session, access } = useSession();
  const [params] = useSearchParams();
  if (access === 'loading') return <FullScreenMessage>Loading…</FullScreenMessage>;

  // Sign-in links for invites land on /?invite=<token>; continue to the join page.
  // (This runs only after loading, so Supabase has already read the sign-in token from the URL.)
  const invite = params.get('invite');
  if (invite) return <Navigate to={`/join/${encodeURIComponent(invite)}`} replace />;

  if (access !== 'open' || !session) return <AuthScreen access={access === 'open' ? 'signed-out' : access} />;
  return <Home userId={session.user.id} email={session.user.email ?? ''} />;
}

/** /join/<token>: sign in (or unlock) first if needed, then show the invite. */
function JoinRoute() {
  const { token = '' } = useParams();
  const { session, access } = useSession();
  if (access === 'loading') return <FullScreenMessage>Loading…</FullScreenMessage>;
  if (access !== 'open' || !session) {
    return <AuthScreen access={access === 'open' ? 'signed-out' : access} inviteToken={token} />;
  }
  return <Join token={token} userId={session.user.id} />;
}
