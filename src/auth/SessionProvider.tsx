import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { accessFor, shouldRelock } from '../lib/lock';
import { pinResetRequested, startedFromEmailLink, startLinkError, supabase } from '../lib/supabase';
import { SessionContext, type SessionState } from './sessionContext';

/**
 * Tracks the signed-in user and whether the app is unlocked.
 *
 * Supabase keeps people signed in on their device. On top of that the app starts locked each
 * time it opens (and after RELOCK_AFTER_MS in the background), and unlocking means proving who
 * you are again with Face ID or your PIN. Opening an emailed sign-in link counts as proof.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(startedFromEmailLink);
  const [settingPin, setSettingPin] = useState(pinResetRequested);
  // Set while a PIN or Face ID sign-in is in flight, so its SIGNED_IN event unlocks the app in the
  // same render (no flash of the lock screen). Other SIGNED_IN events, which Supabase also sends
  // when a tab regains focus, must not unlock anything.
  const expecting = useRef(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });
    // Only set state here: Supabase warns against awaiting other calls inside this callback.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setLoading(false);
      if (event === 'SIGNED_OUT') {
        setUnlocked(false);
        setSettingPin(false);
      } else if (event === 'SIGNED_IN' && expecting.current) {
        setUnlocked(true);
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Lock again after the app has been in the background for a while.
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else {
        if (shouldRelock(hiddenAt, Date.now())) setUnlocked(false);
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  const expectSignIn = useCallback(() => {
    expecting.current = true;
    return () => {
      expecting.current = false;
    };
  }, []);
  const unlock = useCallback(() => setUnlocked(true), []);
  // Only the PIN setup screen calls these, and it only shows when the account has no PIN yet or
  // the person already unlocked (see accessFor), so they can't be used to skip the lock.
  const startPinSetup = useCallback(() => {
    setSettingPin(true);
    setUnlocked(true);
  }, []);
  const finishPinSetup = useCallback(() => {
    setSettingPin(false);
    setUnlocked(true);
  }, []);

  const pinSet = session?.user.user_metadata?.pin_set === true;
  const access = accessFor({ loading, hasSession: Boolean(session), pinSet, unlocked, settingPin });

  const value = useMemo<SessionState>(
    () => ({
      session,
      loading,
      access,
      linkError: startLinkError,
      expectSignIn,
      unlock,
      startPinSetup,
      finishPinSetup,
    }),
    [session, loading, access, expectSignIn, unlock, startPinSetup, finishPinSetup],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}
