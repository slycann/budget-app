import { describe, expect, it } from 'vitest';
import { removeById, sortEntries, upsertById } from './entryList';
import type { Entry } from './types';

const make = (id: string, date: string, created_at: string, amount_cents = 100): Entry => ({
  id,
  household_id: 'h',
  status: 'spent',
  amount_cents,
  planned_amount_cents: null,
  note: id,
  date,
  category_id: null,
  category_source: null,
  is_gift: false,
  is_travel: false,
  created_by: 'u',
  created_at,
  updated_at: created_at,
});

describe('entry list helpers', () => {
  const a = make('a', '2026-12-05', '2026-12-05T10:00:00+00:00');
  const b = make('b', '2026-12-06', '2026-12-06T09:00:00+00:00');
  const c = make('c', '2026-12-06', '2026-12-06T12:00:00+00:00');

  it('sorts newest date first, then most recently added', () => {
    expect(sortEntries([a, b, c]).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });

  it('upsert adds a new entry in sorted position', () => {
    expect(upsertById([c, a], b).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });

  it('upsert replaces an entry with the same id (no duplicates from realtime echoes)', () => {
    const edited = { ...a, amount_cents: 999 };
    const list = upsertById(upsertById([a, b], edited), edited);
    expect(list).toHaveLength(2);
    expect(list.find((e) => e.id === 'a')?.amount_cents).toBe(999);
  });

  it('remove drops the entry, and is a no-op for unknown ids', () => {
    const list = [a, b];
    expect(removeById(list, 'a').map((e) => e.id)).toEqual(['b']);
    expect(removeById(list, 'zzz')).toBe(list);
    expect(removeById(list, undefined)).toBe(list);
  });
});
