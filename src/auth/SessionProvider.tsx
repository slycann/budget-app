import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { SessionContext, type SessionState } from './sessionContext';

/** Tracks the signed-in user. Magic-link sign-ins land back here with the session in the URL. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true });

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ session: data.session, loading: false });
    });
    // Only set state here: Supabase warns against awaiting other calls inside this callback.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}
