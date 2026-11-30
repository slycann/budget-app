// Pure helpers for keeping the local list of entries in sync with inserts, updates and
// deletes, whether they come from this device or from realtime events.

import type { Entry } from './types';

/** Newest date first; within a day, most recently added first. */
export function sortEntries(list: Entry[]): Entry[] {
  return [...list].sort(
    (a, b) => b.date.localeCompare(a.date) || Date.parse(b.created_at) - Date.parse(a.created_at),
  );
}

/** Adds the entry, or replaces the existing one with the same id. */
export function upsertById(list: Entry[], entry: Entry): Entry[] {
  return sortEntries([...list.filter((e) => e.id !== entry.id), entry]);
}

export function removeById(list: Entry[], id: string | undefined): Entry[] {
  if (!id) return list;
  return list.some((e) => e.id === id) ? list.filter((e) => e.id !== id) : list;
}
