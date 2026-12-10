// Signing in. There's no password or PIN: a device that has signed in stays signed in, and
// opening the app goes straight to the budget. A new device (or one that signed out) signs in
// with a code emailed by Supabase, or with Face ID if it was set up there.

/** Emailed codes are 6 digits unless the Supabase project is set to longer ones (up to 10). */
export const CODE_MIN_LENGTH = 6;
export const CODE_MAX_LENGTH = 10;

/** Keeps only digits, as many as a code can have (for typing, pasting and autofill). */
export function cleanCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, CODE_MAX_LENGTH);
}

/**
 * Whether a change to the code box looks like a whole code arriving at once (pasted, or filled in
 * from Mail by the iPhone), so the app can sign in without a tap. Typing digits one at a time
 * never counts, because the app can't tell a 6-digit code from the start of a longer one.
 */
export function codeArrivedWhole(before: string, after: string): boolean {
  return after.length >= CODE_MIN_LENGTH && after.length - before.length > 1;
}

/** The reason an emailed link failed (expired, already used), from the URL hash, or null. */
export function emailLinkError(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!params.has('error') && !params.has('error_code')) return null;
  if (params.get('error_code') === 'otp_expired') {
    return 'That sign-in link has expired or was already used. Ask for a code below instead.';
  }
  return params.get('error_description')?.replace(/\+/g, ' ') || 'That sign-in link didn’t work. Ask for a code below instead.';
}

interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
  name?: string;
  /** Supabase wraps browser WebAuthn errors and keeps the original here. */
  cause?: { name?: string };
}

/** A plain-language message for an error from signing in. */
export function authErrorMessage(error: unknown): string {
  const e = (error ?? {}) as AuthErrorLike;
  if (e.code === 'otp_expired') return "That code didn't work. Check it, or send a new one.";
  // Supabase allows one email per address per minute and says how long to wait.
  const wait = /after (\d+) seconds?/.exec(e.message ?? '');
  if (wait) return `Wait ${wait[1]} seconds, then ask for another code.`;
  if (e.code === 'over_email_send_rate_limit') return 'Too many sign-in emails were sent. Wait a while, then try again.';
  if (e.status === 429 || e.code === 'over_request_rate_limit') {
    return 'Too many tries. Wait a few minutes, then try again.';
  }
  if (e.code === 'email_address_invalid') return "That email address doesn't look right.";
  if (e.name === 'NotAllowedError' || e.cause?.name === 'NotAllowedError' || e.code === 'ERROR_CEREMONY_ABORTED') {
    return 'Face ID was cancelled or timed out.';
  }
  return e.message || 'Something went wrong. Try again.';
}

/** Registering Face ID again on a device that already has it set up. */
export function isAlreadyRegisteredError(error: unknown): boolean {
  return (error as AuthErrorLike | null)?.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED';
}
