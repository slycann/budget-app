import { describe, expect, it } from 'vitest';
import { defaultPlannedDate, markSpentPatch, plannedGroups } from './planned';
import { barSegments, computeTotals } from './totals';
import type { Entry, EntryStatus } from './types';

const december = { start_date: '2026-12-01', end_date: '2026-12-31', amount_cents: 200_000 };

let seq = 0;
const make = (status: EntryStatus, amount_cents: number, date: string, note = 'x'): Entry => ({
  id: `e${++seq}`,
  household_id: 'h',
  status,
  amount_cents,
  planned_amount_cents: null,
  note,
  date,
  category_id: null,
  category_source: null,
  is_gift: false,
  is_travel: false,
  created_by: 'u',
  created_at: `2026-12-01T00:00:${String(seq).padStart(2, '0')}Z`,
  updated_at: '2026-12-01T00:00:00Z',
});

describe('plannedGroups', () => {
  it('splits planned costs into overdue and upcoming, soonest first, ignoring purchases', () => {
    const entries = [
      make('planned', 1000, '2026-12-20', 'concert'),
      make('planned', 1000, '2026-12-03', 'haircut'),
      make('planned', 1000, '2026-11-28', 'from last month'),
      make('planned', 1000, '2026-12-07', 'today'),
      make('spent', 1000, '2026-12-02', 'coffee'),
    ];
    const { overdue, upcoming } = plannedGroups(entries, december, '2026-12-07');
    expect(overdue.map((e) => e.note)).toEqual(['from last month', 'haircut']);
    expect(upcoming.map((e) => e.note)).toEqual(['today', 'concert']);
  });

  it('for a past period, shows only that period’s unresolved planned costs', () => {
    const november = { start_date: '2026-11-01', end_date: '2026-11-30' };
    const entries = [
      make('planned', 1000, '2026-10-15', 'october'),
      make('planned', 1000, '2026-11-28', 'november'),
      make('planned', 1000, '2026-12-03', 'december'),
    ];
    const { overdue, upcoming } = plannedGroups(entries, november, '2026-12-07', false);
    expect(overdue.map((e) => e.note)).toEqual(['november']);
    expect(upcoming).toEqual([]);
  });

  it('for a future period, everything in it is upcoming', () => {
    const january = { start_date: '2027-01-01', end_date: '2027-01-31' };
    const entries = [make('planned', 1000, '2026-12-03', 'overdue now'), make('planned', 1000, '2027-01-09', 'ski trip')];
    const { overdue, upcoming } = plannedGroups(entries, january, '2026-12-07', false);
    expect(overdue).toEqual([]);
    expect(upcoming.map((e) => e.note)).toEqual(['ski trip']);
  });
});

describe('markSpentPatch', () => {
  it('becomes a purchase with the real amount and keeps the estimate', () => {
    expect(markSpentPatch({ amount_cents: 12_000 }, 9_500, '2026-12-14')).toEqual({
      status: 'spent',
      amount_cents: 9_500,
      planned_amount_cents: 12_000,
      date: '2026-12-14',
    });
  });
});

describe('defaultPlannedDate', () => {
  it('is the last day of the period', () => {
    expect(defaultPlannedDate(december, '2026-12-07')).toBe('2026-12-31');
  });
});

describe('PLAN.md Phase 3 "done when"', () => {
  it('a $120 planned dinner lowers available but not remaining; marking it spent at $95 moves $95 into spent', () => {
    const today = '2026-12-07';
    const groceries = make('spent', 10_000, '2026-12-02');
    const before = computeTotals(december, [groceries], today);

    const dinner = make('planned', 12_000, '2026-12-14', 'Dinner with friends');
    const planned = computeTotals(december, [groceries, dinner], today);
    expect(planned.remaining).toBe(before.remaining);
    expect(planned.available).toBe(before.available - 12_000);
    expect(planned.held).toBe(12_000);

    const spentDinner = { ...dinner, ...markSpentPatch(dinner, 9_500, '2026-12-14') } as Entry;
    const after = computeTotals(december, [groceries, spentDinner], today);
    expect(after.spent).toBe(before.spent + 9_500);
    expect(after.held).toBe(0);
    expect(after.remaining).toBe(before.remaining - 9_500);
  });
});

describe('barSegments', () => {
  it('shows spent then planned as shares of the budget', () => {
    expect(barSegments({ budget: 200_000, spent: 100_000, held: 20_000 })).toEqual({ spentPct: 50, plannedPct: 10 });
  });

  it('never overflows when spending and plans exceed the budget', () => {
    expect(barSegments({ budget: 100_000, spent: 90_000, held: 30_000 })).toEqual({ spentPct: 90, plannedPct: 10 });
    expect(barSegments({ budget: 100_000, spent: 150_000, held: 10_000 })).toEqual({ spentPct: 100, plannedPct: 0 });
  });

  it('handles a zero budget', () => {
    expect(barSegments({ budget: 0, spent: 500, held: 0 })).toEqual({ spentPct: 100, plannedPct: 0 });
    expect(barSegments({ budget: 0, spent: 0, held: 0 })).toEqual({ spentPct: 0, plannedPct: 0 });
  });
});
