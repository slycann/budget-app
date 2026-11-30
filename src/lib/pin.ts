// PINs: each person's 6-digit code. Behind the scenes a PIN is the password on that person's
// Supabase account, so Supabase checks it and slows down repeated wrong guesses.

/** Supabase requires passwords of at least 6 characters, so a PIN is exactly 6 digits. */
export const PIN_LENGTH = 6;

/** Keeps only digits, up to PIN_LENGTH of them (for typing and pasting into a PIN field). */
export function cleanPin(input: string): string {
  return input.replace(/\D/g, '').slice(0, PIN_LENGTH);
}

/** Why a new PIN can't be used, or null if it's fine. */
export function pinProblem(pin: string): string | null {
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) return `Use exactly ${PIN_LENGTH} digits.`;
  if (/^(\d)\1+$/.test(pin)) return 'Avoid using one digit over and over. Pick something harder to guess.';
  const steps = new Set<number>();
  for (let i = 1; i < pin.length; i++) steps.add((Number(pin[i]) - Number(pin[i - 1]) + 10) % 10);
  if (steps.size === 1 && (steps.has(1) || steps.has(9))) {
    return 'Avoid counting up or down (like 123456). Pick something harder to guess.';
  }
  return null;
}

interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
  name?: string;
  /** Supabase wraps browser WebAuthn errors and keeps the original here. */
  cause?: { name?: string };
}

/** A plain-language message for an error from signing in or setting a PIN. */
export function authErrorMessage(error: unknown): string {
  const e = (error ?? {}) as AuthErrorLike;
  if (e.code === 'invalid_credentials') return "That PIN doesn't match. Try again.";
  if (e.status === 429 || e.code === 'over_request_rate_limit') {
    return 'Too many tries. Wait a few minutes, then try again.';
  }
  if (e.code === 'reauthentication_needed') {
    return 'For security, sign in again with an email link before setting your PIN.';
  }
  if (e.code === 'weak_password') return "Supabase didn't accept that PIN. Try a different one.";
  if (e.name === 'NotAllowedError' || e.cause?.name === 'NotAllowedError' || e.code === 'ERROR_CEREMONY_ABORTED') {
    return 'Face ID was cancelled or timed out.';
  }
  return e.message || 'Something went wrong. Try again.';
}

/** Supabase refuses a new password that equals the current one; for a PIN reset that's fine. */
export function isSamePinError(error: unknown): boolean {
  return (error as AuthErrorLike | null)?.code === 'same_password';
}

/** Registering Face ID again on a device that already has it set up. */
export function isAlreadyRegisteredError(error: unknown): boolean {
  return (error as AuthErrorLike | null)?.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED';
}
