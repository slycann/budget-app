import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

/** What to show: nothing yet, the sign-in screen, or the app. */
export type Access = 'loading' | 'signed-out' | 'open';

export interface SessionState {
  session: Session | null;
  loading: boolean;
  access: Access;
  /** Why the emailed link this page was opened from didn't work, if it didn't. */
  linkError: string | null;
}

export const SessionContext = createContext<SessionState>({
  session: null,
  loading: true,
  access: 'loading',
  linkError: null,
});

export function useSession(): SessionState {
  return useContext(SessionContext);
}
