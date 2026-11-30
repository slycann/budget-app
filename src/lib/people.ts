// People who have signed in on this device, so the sign-in screen can show their names
// ("Who's this?") instead of asking for an email each time. Kept in this browser only; the
// sign-in page never asks the server who is in the household, so it reveals nothing to someone
// who just has the link.

export interface Person {
  userId: string;
  email: string;
  /** The name others see in the budget, or the start of the email until the budget loads. */
  name: string;
  /** Face ID (a passkey) was set up for this person on this device. */
  faceId: boolean;
  /** Most recent sign-in on this device (ms since epoch); the list is newest first. */
  lastUsed: number;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'budget.people.v1';

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage can be blocked entirely (some private-browsing modes)
  }
}

function isPerson(value: unknown): value is Person {
  const p = value as Person;
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof p.userId === 'string' &&
    typeof p.email === 'string' &&
    typeof p.name === 'string' &&
    typeof p.faceId === 'boolean' &&
    typeof p.lastUsed === 'number'
  );
}

export function readPeople(store: Store | null = browserStore()): Person[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isPerson).sort((a, b) => b.lastUsed - a.lastUsed) : [];
  } catch {
    return [];
  }
}

function write(people: Person[], store: Store | null): Person[] {
  try {
    store?.setItem(KEY, JSON.stringify(people));
  } catch {
    // Full or blocked storage: the list is a convenience, so carry on without it.
  }
  return readPeople(store);
}

/** The part of an email before the @, as a stand-in name. */
export function nameFromEmail(email: string): string {
  return email.split('@')[0] || email;
}

/**
 * Adds or updates someone after they sign in. Without a name it keeps the one already saved,
 * so a sign-in doesn't overwrite the budget name with the email.
 */
export function rememberPerson(
  { userId, email, name }: { userId: string; email: string; name?: string },
  store: Store | null = browserStore(),
  now = Date.now(),
): Person[] {
  const people = readPeople(store);
  const existing = people.find((p) => p.userId === userId);
  const updated: Person = {
    userId,
    email,
    name: name?.trim() || existing?.name || nameFromEmail(email),
    faceId: existing?.faceId ?? false,
    lastUsed: now,
  };
  return write([updated, ...people.filter((p) => p.userId !== userId)], store);
}

/** Updates someone's name without moving them to the top of the list. */
export function renamePerson(userId: string, name: string, store: Store | null = browserStore()): Person[] {
  const people = readPeople(store);
  if (!name.trim() || !people.some((p) => p.userId === userId && p.name !== name.trim())) return people;
  return write(people.map((p) => (p.userId === userId ? { ...p, name: name.trim() } : p)), store);
}

export function setFaceId(userId: string, on: boolean, store: Store | null = browserStore()): Person[] {
  return write(readPeople(store).map((p) => (p.userId === userId ? { ...p, faceId: on } : p)), store);
}

export function forgetPerson(userId: string, store: Store | null = browserStore()): Person[] {
  return write(readPeople(store).filter((p) => p.userId !== userId), store);
}
