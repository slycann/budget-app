// Who is waiting for a sign-in code on this device. iPhones can restart a home-screen app while
// you're in Mail getting the code; without this it would come back asking for your email again.

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'budget.pendingCode.v1';
/** Supabase's codes last an hour unless the project says otherwise. */
const LASTS_MS = 60 * 60 * 1000;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage can be blocked entirely (some private-browsing modes)
  }
}

export function savePendingCode(email: string, store: Store | null = browserStore(), now = Date.now()): void {
  try {
    store?.setItem(KEY, JSON.stringify({ email, sentAt: now }));
  } catch {
    // Full or blocked storage: the code box still works until the app is restarted.
  }
}

/** The email a code was sent to in the last hour, or null. */
export function readPendingCode(store: Store | null = browserStore(), now = Date.now()): string | null {
  try {
    const saved = JSON.parse(store?.getItem(KEY) ?? 'null') as { email?: unknown; sentAt?: unknown } | null;
    if (typeof saved?.email !== 'string' || typeof saved.sentAt !== 'number') return null;
    return now - saved.sentAt < LASTS_MS ? saved.email : null;
  } catch {
    return null;
  }
}

export function clearPendingCode(store: Store | null = browserStore()): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing was saved, so there's nothing to clear.
  }
}
