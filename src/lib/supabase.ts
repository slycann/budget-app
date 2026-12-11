import { createClient } from '@supabase/supabase-js';
import { emailLinkError } from './signIn';

// Read before the client starts, which consumes the sign-in token in the URL hash.
const startHash = typeof window === 'undefined' ? '' : window.location.hash;
/** Why the emailed link this page was opened from failed (expired, already used), if it did. */
export const startLinkError = emailLinkError(startHash);

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** False until .env.local has the project URL and publishable key. The app shows setup steps instead. */
export const isConfigured = Boolean(url && key);

export const supabase = createClient(url || 'http://localhost:54321', key || 'not-configured');

/** Supabase returns plain error objects; turn them into Errors with readable messages. */
export function toError(error: { message: string } | null | undefined, fallback = 'Something went wrong'): Error {
  return new Error(error?.message || fallback);
}
