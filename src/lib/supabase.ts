import { createClient } from '@supabase/supabase-js';
import { cameFromEmailLink, emailLinkError } from './lock';

// Read before the client starts, which consumes the sign-in token in the URL hash.
const startHash = typeof window === 'undefined' ? '' : window.location.hash;
/** This page load came from an emailed sign-in link, which counts as unlocking the app. */
export const startedFromEmailLink = cameFromEmailLink(startHash);
/** Why the emailed link failed (expired, already used), if it did. */
export const startLinkError = emailLinkError(startHash);
/** A "forgot PIN" link: go straight to choosing a new PIN. Only honored with a fresh link sign-in. */
export const pinResetRequested =
  startedFromEmailLink && new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search).has('reset-pin');

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** False until .env.local has the project URL and publishable key. The app shows setup steps instead. */
export const isConfigured = Boolean(url && key);

export const supabase = createClient(url || 'http://localhost:54321', key || 'not-configured');

/** Supabase returns plain error objects; turn them into Errors with readable messages. */
export function toError(error: { message: string } | null | undefined, fallback = 'Something went wrong'): Error {
  return new Error(error?.message || fallback);
}
