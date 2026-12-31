import type { Session } from '@supabase/supabase-js';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearPendingCode } from '../lib/pendingCode';
import { startLinkError, supabase } from '../lib/supabase';
import { SessionContext, type SessionState } from './sessionContext';

/**
 * Tracks the signed-in user. Supabase keeps each device signed in (its saved session is the
 * device's proof), so once a device has signed in the app opens straight to the budget.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });
    // Only set state here: Supabase warns against awaiting other calls inside this callback.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Signed in, by code, link or Face ID: nobody is waiting for a code anymore.
  const signedIn = session !== null;
  useEffect(() => {
    if (signedIn) clearPendingCode();
  }, [signedIn]);

  const value = useMemo<SessionState>(
    () => ({
      session,
      loading,
      access: loading ? 'loading' : session ? 'open' : 'signed-out',
      linkError: startLinkError,
    }),
    [session, loading],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}
