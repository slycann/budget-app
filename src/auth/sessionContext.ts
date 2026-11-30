import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';
import type { Access } from '../lib/lock';

export interface SessionState {
  session: Session | null;
  loading: boolean;
  /** What to show: sign-in, PIN setup, the lock screen, or the app. */
  access: Access;
  /** Why the emailed link this page was opened from didn't work, if it didn't. */
  linkError: string | null;
  /** Call right before a sign-in that should also unlock the app (PIN or Face ID). Returns a cleanup. */
  expectSignIn: () => () => void;
  /** Marks the app unlocked (after a PIN or Face ID check succeeded). */
  unlock: () => void;
  /** Keeps the PIN setup screen up while it runs, including the Face ID offer at the end. */
  startPinSetup: () => void;
  finishPinSetup: () => void;
}

const noop = () => {};

export const SessionContext = createContext<SessionState>({
  session: null,
  loading: true,
  access: 'loading',
  linkError: null,
  expectSignIn: () => noop,
  unlock: noop,
  startPinSetup: noop,
  finishPinSetup: noop,
});

export function useSession(): SessionState {
  return useContext(SessionContext);
}
