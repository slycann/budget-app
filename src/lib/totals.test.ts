import { describe, expect, it } from 'vitest';
import { computeTotals } from './totals';
import type { EntryStatus } from './types';

const december = { start_date: '2026-12-01', end_date: '2026-12-31', amount_cents: 200_000 };
const entry = (status: EntryStatus, amount_cents: number, date = '2026-12-05') => ({ status, amount_cents, date });

describe('computeTotals', () => {
  it('matches the example in PLAN.md', () => {
    const totals = computeTotals(
      december,
      [entry('spent', 100_000), entry('spent', 15_760), entry('planned', 12_000, '2026-12-14'), entry('planned', 11_000, '2026-12-20')],
      '2026-12-07',
    );
    expect(totals).toEqual({
      budget: 200_000,
      spent: 115_760, // $1,157.60
      held: 23_000, // $230.00
      remaining: 84_240, // $842.40
      available: 61_240, // $612.40
      daysLeft: 25,
      dailyPace: 2_450, // ≈ $24.50/day
    });
  });

  it('ignores entries outside the period', () => {
    const totals = computeTotals(
      december,
      [entry('spent', 5_000, '2026-11-30'), entry('spent', 1_000, '2026-12-01'), entry('planned', 9_000, '2027-01-01'), entry('spent', 2_000, '2026-12-31')],
      '2026-12-10',
    );
    expect(totals.spent).toBe(3_000);
    expect(totals.held).toBe(0);
  });

  it('subtracts refunds (negative amounts) from spent', () => {
    const totals = computeTotals(december, [entry('spent', 10_000), entry('spent', -2_500)], '2026-12-10');
    expect(totals.spent).toBe(7_500);
    expect(totals.remaining).toBe(192_500);
  });

  it('goes negative when overspent', () => {
    const totals = computeTotals(december, [entry('spent', 190_000), entry('planned', 20_000)], '2026-12-10');
    expect(totals.remaining).toBe(10_000);
    expect(totals.available).toBe(-10_000);
  });

  it('counts days left including today', () => {
    expect(computeTotals(december, [], '2026-12-01').daysLeft).toBe(31);
    expect(computeTotals(december, [], '2026-12-31').daysLeft).toBe(1);
  });

  it('uses the whole period before it starts, and zero after it ends', () => {
    expect(computeTotals(december, [], '2026-11-20').daysLeft).toBe(31);
    const after = computeTotals(december, [], '2027-01-02');
    expect(after.daysLeft).toBe(0);
    expect(after.dailyPace).toBeNull();
  });
});
