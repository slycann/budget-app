import { describe, expect, it } from 'vitest';
import initSql from '../../supabase/migrations/20261130000000_init.sql?raw';
import {
  categoryBreakdown,
  categoryNameError,
  DEFAULT_CATEGORIES,
  nextCategoryColor,
  sortCategories,
  UNCATEGORIZED,
} from './categories';
import { computeTotals } from './totals';
import type { Category, Entry, EntryStatus } from './types';

const cat = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  household_id: 'h',
  name,
  color: null,
  icon: null,
  archived: false,
  ...extra,
});

let seq = 0;
const entry = (status: EntryStatus, amount_cents: number, category_id: string | null, date = '2026-12-05'): Entry => ({
  id: `e${++seq}`,
  household_id: 'h',
  status,
  amount_cents,
  planned_amount_cents: null,
  note: 'x',
  date,
  category_id,
  category_source: null,
  is_gift: false,
  is_travel: false,
  created_by: 'u',
  created_at: '2026-12-05T00:00:00Z',
  updated_at: '2026-12-05T00:00:00Z',
});

const december = { start_date: '2026-12-01', end_date: '2026-12-31', amount_cents: 200_000 };

describe('sortCategories', () => {
  it('sorts by name with Other last', () => {
    const sorted = sortCategories([cat('1', 'Other'), cat('2', 'Travel'), cat('3', 'Coffee')]);
    expect(sorted.map((c) => c.name)).toEqual(['Coffee', 'Travel', 'Other']);
  });
});

describe('categoryNameError', () => {
  const list = [cat('1', 'Coffee'), cat('2', 'Pets', { archived: true })];

  it('accepts a new name', () => {
    expect(categoryNameError('Kids', list)).toBeNull();
  });

  it('rejects blank and overly long names', () => {
    expect(categoryNameError('   ', list)).toMatch(/name/);
    expect(categoryNameError('x'.repeat(41), list)).toMatch(/40/);
  });

  it('rejects duplicates, ignoring case and spaces, and mentions hidden ones', () => {
    expect(categoryNameError(' coffee ', list)).toBe("There's already a category called Coffee.");
    expect(categoryNameError('pets', list)).toBe("There's already a category called Pets (hidden).");
  });

  it('lets a category keep its own name when renaming', () => {
    expect(categoryNameError('COFFEE', list, '1')).toBeNull();
  });
});

describe('nextCategoryColor', () => {
  it('hands out a color not used yet', () => {
    const first = nextCategoryColor([]);
    expect(nextCategoryColor([cat('1', 'A', { color: first })])).not.toBe(first);
  });
});

describe('categoryBreakdown', () => {
  const known = new Map([cat('food', 'Groceries'), cat('fun', 'Entertainment')].map((c) => [c.id, c]));

  it('totals spent and planned per category, biggest first', () => {
    const rows = categoryBreakdown(
      [
        entry('spent', 5_000, 'food'),
        entry('spent', 2_000, 'food'),
        entry('planned', 11_000, 'fun', '2026-12-20'),
        entry('spent', 1_000, 'fun'),
        entry('spent', 700, null),
      ],
      december,
      known,
    );
    expect(rows).toEqual([
      { key: 'fun', spent: 1_000, planned: 11_000, total: 12_000 },
      { key: 'food', spent: 7_000, planned: 0, total: 7_000 },
      { key: UNCATEGORIZED, spent: 700, planned: 0, total: 700 },
    ]);
  });

  it('puts entries from deleted categories under uncategorized', () => {
    const rows = categoryBreakdown([entry('spent', 900, 'gone')], december, known);
    expect(rows).toEqual([{ key: UNCATEGORIZED, spent: 900, planned: 0, total: 900 }]);
  });

  it('adds up to the summary card totals, refunds and out-of-period entries included', () => {
    const entries = [
      entry('spent', 10_000, 'food'),
      entry('spent', -2_500, 'food'),
      entry('planned', 4_500, 'fun', '2026-11-20'), // overdue from last month: not in this period
      entry('planned', 3_000, 'fun', '2026-12-28'),
      entry('spent', 800, null, '2027-01-02'),
    ];
    const rows = categoryBreakdown(entries, december, known);
    const totals = computeTotals(december, entries, '2026-12-07');
    expect(rows.reduce((s, r) => s + r.spent, 0)).toBe(totals.spent);
    expect(rows.reduce((s, r) => s + r.planned, 0)).toBe(totals.held);
  });

  it('drops categories whose entries cancel out', () => {
    const rows = categoryBreakdown([entry('spent', 1_000, 'food'), entry('spent', -1_000, 'food')], december, known);
    expect(rows).toEqual([]);
  });
});

describe('DEFAULT_CATEGORIES', () => {
  it('matches the categories create_household seeds', () => {
    const seeded = [...initSql.matchAll(/^\s*\('([^']+)',\s*'(#[0-9a-f]{6})',\s*'([^']+)'\)/gm)].map(([, name, color, icon]) => ({
      name,
      color,
      icon,
    }));
    expect(seeded).toEqual(DEFAULT_CATEGORIES);
  });
});
