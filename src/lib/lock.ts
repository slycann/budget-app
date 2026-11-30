// What the app shows for the current sign-in state. The app asks for Face ID or a PIN each time
// it opens, and again after it has been in the background for a while, like a banking app.

/** How long the app can sit in the background before it asks for Face ID or the PIN again. */
export const RELOCK_AFTER_MS = 5 * 60 * 1000;

export type Access =
  | 'loading'
  | 'signed-out' // no session on this device: show the sign-in screen
  | 'set-pin' // signed in but has no PIN yet (or asked to reset it): choose one
  | 'locked' // signed in with a PIN, but hasn't unlocked since the app opened
  | 'open';

export interface AccessInput {
  loading: boolean;
  hasSession: boolean;
  /** The account already has a PIN (user_metadata.pin_set). */
  pinSet: boolean;
  /** Proved who they are since the app opened: PIN, Face ID or an emailed link. */
  unlocked: boolean;
  /** In the middle of choosing a PIN (stays set until they finish, including the Face ID offer). */
  settingPin: boolean;
}

/**
 * The order matters for safety: someone who already has a PIN only reaches "set-pin" after
 * unlocking, so editing the URL can't skip the lock.
 */
export function accessFor({ loading, hasSession, pinSet, unlocked, settingPin }: AccessInput): Access {
  if (loading) return 'loading';
  if (!hasSession) return 'signed-out';
  if (!pinSet) return 'set-pin';
  if (!unlocked) return 'locked';
  if (settingPin) return 'set-pin';
  return 'open';
}

export function shouldRelock(hiddenAt: number | null, now: number): boolean {
  return hiddenAt !== null && now - hiddenAt >= RELOCK_AFTER_MS;
}

/** True when the page was opened from an emailed sign-in link (the session arrives in the URL hash). */
export function cameFromEmailLink(hash: string): boolean {
  return /(^#|&)access_token=/.test(hash);
}

/** The reason an emailed link failed (expired, already used), from the URL hash, or null. */
export function emailLinkError(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!params.has('error') && !params.has('error_code')) return null;
  if (params.get('error_code') === 'otp_expired') {
    return 'That sign-in link has expired or was already used. Ask for a new one below.';
  }
  return params.get('error_description')?.replace(/\+/g, ' ') || 'That sign-in link didn’t work. Ask for a new one below.';
}
