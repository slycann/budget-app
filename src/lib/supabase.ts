import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** False until .env.local has the project URL and publishable key. The app shows setup steps instead. */
export const isConfigured = Boolean(url && key);

export const supabase = createClient(url || 'http://localhost:54321', key || 'not-configured');

/** Supabase returns plain error objects; turn them into Errors with readable messages. */
export function toError(error: { message: string } | null | undefined, fallback = 'Something went wrong'): Error {
  return new Error(error?.message || fallback);
}
