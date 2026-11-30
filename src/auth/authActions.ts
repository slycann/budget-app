import { useEffect, useMemo, useState } from 'react';
import { signInRedirect } from '../lib/invites';
import { rememberPerson, setFaceId } from '../lib/people';
import { authErrorMessage, isAlreadyRegisteredError, isSamePinError } from '../lib/pin';
import { supabase } from '../lib/supabase';
import { useSession } from './sessionContext';

/**
 * Everything the sign-in screens can do. The screens take this as a prop, so the dev-only
 * preview page can pass a fake version and show them without a real account.
 * Every method throws an Error with a message that's ready to show.
 */
export interface AuthActions {
  /** Sign in (or unlock) with an email and PIN. */
  signInWithPin: (email: string, pin: string) => Promise<void>;
  /** Sign in (or unlock) with Face ID, Touch ID or another passkey. */
  signInWithFaceId: () => Promise<void>;
  /** Emails a sign-in link. Opening it leads to choosing a PIN (the "first time / forgot PIN" path). */
  sendEmailLink: (email: string, opts?: { invite?: string }) => Promise<void>;
  /** Checks the current PIN without changing anything (before changing it). */
  checkPin: (pin: string) => Promise<void>;
  /** Saves a new PIN for the signed-in person. */
  savePin: (pin: string) => Promise<void>;
  /** Sets up Face ID for the signed-in person on this device. */
  turnOnFaceId: () => Promise<void>;
  /** Signs out on this device only, back to "Who's using the budget?". */
  switchPerson: () => Promise<void>;
}

export function useAuthActions(): AuthActions {
  const { session, expectSignIn, unlock } = useSession();
  const userId = session?.user.id;
  const userEmail = session?.user.email ?? '';

  return useMemo<AuthActions>(
    () => ({
      async signInWithPin(email, pin) {
        const done = expectSignIn();
        try {
          const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pin });
          if (error) throw new Error(authErrorMessage(error));
          rememberPerson({ userId: data.user.id, email: data.user.email ?? email.trim() });
          unlock();
        } finally {
          done();
        }
      },

      async signInWithFaceId() {
        const done = expectSignIn();
        try {
          const { data, error } = await supabase.auth.signInWithPasskey();
          if (error) throw new Error(authErrorMessage(error));
          if (data.user) {
            rememberPerson({ userId: data.user.id, email: data.user.email ?? '' });
            setFaceId(data.user.id, true);
          }
          unlock();
        } finally {
          done();
        }
      },

      async sendEmailLink(email, opts = {}) {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: signInRedirect(window.location.origin, import.meta.env.BASE_URL, {
              invite: opts.invite,
              resetPin: true,
            }),
          },
        });
        if (error) throw new Error(authErrorMessage(error));
      },

      async checkPin(pin) {
        const { error } = await supabase.auth.signInWithPassword({ email: userEmail, password: pin });
        if (error) throw new Error(authErrorMessage(error));
      },

      async savePin(pin) {
        const { error } = await supabase.auth.updateUser({ password: pin, data: { pin_set: true } });
        if (!error) return;
        // Choosing the PIN you already had (common after "forgot PIN") is fine.
        if (!isSamePinError(error)) throw new Error(authErrorMessage(error));
        const retry = await supabase.auth.updateUser({ data: { pin_set: true } });
        if (retry.error) throw new Error(authErrorMessage(retry.error));
      },

      async turnOnFaceId() {
        if (!userId) throw new Error('Sign in first.');
        const { error } = await supabase.auth.registerPasskey();
        if (error && !isAlreadyRegisteredError(error)) throw new Error(authErrorMessage(error));
        rememberPerson({ userId, email: userEmail });
        setFaceId(userId, true);
      },

      async switchPerson() {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw new Error(authErrorMessage(error));
      },
    }),
    [userId, userEmail, expectSignIn, unlock],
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
