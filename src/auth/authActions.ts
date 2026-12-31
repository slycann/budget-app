import { useEffect, useMemo, useState } from 'react';
import { signInRedirect } from '../lib/invites';
import { rememberPerson, setFaceId } from '../lib/people';
import { savePendingCode } from '../lib/pendingCode';
import { authErrorMessage, isAlreadyRegisteredError } from '../lib/signIn';
import { supabase } from '../lib/supabase';
import { useSession } from './sessionContext';

/**
 * Everything the sign-in screens can do. The screens take this as a prop, so the dev-only
 * preview page can pass a fake version and show them without a real account.
 * Every method throws an Error with a message that's ready to show.
 */
export interface AuthActions {
  /** Emails a sign-in code (creating the account the first time). */
  sendCode: (email: string, opts?: { invite?: string }) => Promise<void>;
  /** Signs in with the emailed code. */
  verifyCode: (email: string, code: string) => Promise<void>;
  /** Signs in with Face ID, Touch ID or another passkey. */
  signInWithFaceId: () => Promise<void>;
  /** Sets up Face ID for the signed-in person on this device. */
  turnOnFaceId: () => Promise<void>;
}

export function useAuthActions(): AuthActions {
  const { session } = useSession();
  const userId = session?.user.id;
  const userEmail = session?.user.email ?? '';

  return useMemo<AuthActions>(
    () => ({
      async sendCode(email, opts = {}) {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          // The email also has a link, for anyone who'd rather tap it (it opens in the browser).
          options: { emailRedirectTo: signInRedirect(window.location.origin, import.meta.env.BASE_URL, { invite: opts.invite }) },
        });
        if (error) throw new Error(authErrorMessage(error));
        savePendingCode(email.trim());
      },

      async verifyCode(email, code) {
        const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
        if (error) throw new Error(authErrorMessage(error));
        if (data.user) rememberPerson({ userId: data.user.id, email: data.user.email ?? email.trim() });
      },

      async signInWithFaceId() {
        const { data, error } = await supabase.auth.signInWithPasskey();
        if (error) throw new Error(authErrorMessage(error));
        if (data.user) {
          rememberPerson({ userId: data.user.id, email: data.user.email ?? '' });
          setFaceId(data.user.id, true);
        }
      },

      async turnOnFaceId() {
        if (!userId) throw new Error('Sign in first.');
        const { error } = await supabase.auth.registerPasskey();
        if (error && !isAlreadyRegisteredError(error)) throw new Error(authErrorMessage(error));
        rememberPerson({ userId, email: userEmail });
        setFaceId(userId, true);
      },
    }),
    [userId, userEmail],
  );
}

/** Whether this device can use Face ID / Touch ID (a platform passkey) in this browser. */
export function useFaceIdAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    const check = window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable;
    if (typeof check !== 'function') return;
    check
      .call(window.PublicKeyCredential)
      .then((ok) => {
        if (active) setAvailable(ok);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return available;
}
