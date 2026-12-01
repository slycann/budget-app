import { describe, expect, it } from 'vitest';
import { isSaved, NEXT_PERIOD_ID, periodKind, periodNav, periodTimeline, sameRange, upcomingPeriod, upsertPeriod } from './periods';
import type { BudgetPeriod } from './types';

const period = (id: string, start_date: string, end_date: string, amount_cents = 200_000): BudgetPeriod => ({
  id,
  household_id: 'h',
  start_date,
  end_date,
  amount_cents,
});

const oct = period('oct', '2026-10-01', '2026-10-31', 180_000);
const nov = period('nov', '2026-11-01', '2026-11-30', 190_000);
const dec = period('dec', '2026-12-01', '2026-12-31');

describe('upcomingPeriod', () => {
  it('is the next calendar month at the current amount', () => {
    expect(upcomingPeriod(dec)).toEqual(period(NEXT_PERIOD_ID, '2027-01-01', '2027-01-31'));
    expect(upcomingPeriod(period('jan', '2028-01-01', '2028-01-31')).end_date).toBe('2028-02-29');
  });

  it('after a period that ends mid-month, covers the rest of that month', () => {
    expect(upcomingPeriod(period('p', '2026-12-01', '2026-12-15'))).toMatchObject({ start_date: '2026-12-16', end_date: '2026-12-31' });
  });
});

describe('periodTimeline', () => {
  it('lists saved periods oldest first, then the current one, then a stand-in for next month', () => {
    const timeline = periodTimeline([dec, oct, nov], dec);
    expect(timeline.map((p) => p.id)).toEqual(['oct', 'nov', 'dec', NEXT_PERIOD_ID]);
    expect(timeline[3]).toMatchObject({ start_date: '2027-01-01', amount_cents: 200_000 });
  });

  it('uses a saved next period instead of the stand-in, and nothing further ahead', () => {
    const jan = period('jan', '2027-01-01', '2027-01-31', 250_000);
    const feb = period('feb', '2027-02-01', '2027-02-28');
    expect(periodTimeline([oct, nov, dec, feb, jan], dec).map((p) => p.id)).toEqual(['oct', 'nov', 'dec', 'jan']);
  });

  it('skips months nobody opened the app in', () => {
    const aug = period('aug', '2026-08-01', '2026-08-31');
    expect(periodTimeline([aug, nov, dec], dec).map((p) => p.id)).toEqual(['aug', 'nov', 'dec', NEXT_PERIOD_ID]);
  });

  it('prefers the given current period over a stale copy in the saved list', () => {
    const fresh = { ...dec, amount_cents: 300_000 };
    const timeline = periodTimeline([oct, dec], fresh);
    expect(timeline[1].amount_cents).toBe(300_000);
    expect(timeline[2].amount_cents).toBe(300_000);
  });

  it('works before the saved list has loaded', () => {
    expect(periodTimeline([], dec).map((p) => p.id)).toEqual(['dec', NEXT_PERIOD_ID]);
  });
});

describe('periodKind and isSaved', () => {
  it('tells past, current and future apart', () => {
    expect(periodKind(nov, dec)).toBe('past');
    expect(periodKind(dec, dec)).toBe('current');
    expect(periodKind(upcomingPeriod(dec), dec)).toBe('future');
    expect(isSaved(upcomingPeriod(dec))).toBe(false);
    expect(isSaved(dec)).toBe(true);
  });
});

describe('sameRange and upsertPeriod', () => {
  it('compares dates only', () => {
    const copy: BudgetPeriod = { ...dec, id: 'other', amount_cents: 1 };
    expect(sameRange(dec, copy)).toBe(true);
    expect(sameRange(dec, nov)).toBe(false);
  });

  it('keeps the list in date order and replaces by id', () => {
    const list = upsertPeriod(upsertPeriod([dec], oct), { ...dec, amount_cents: 5 });
    expect(list.map((p) => [p.id, p.amount_cents])).toEqual([
      ['oct', 180_000],
      ['dec', 5],
    ]);
  });
});

describe('periodNav', () => {
  it('opens on the current period, with the previous one and next month either side', () => {
    const nav = periodNav([oct, nov, dec], dec, null);
    expect(nav.viewed).toBe(dec);
    expect(nav.kind).toBe('current');
    expect(nav.prev?.id).toBe('nov');
    expect(nav.next?.id).toBe(NEXT_PERIOD_ID);
  });

  it('steps back to the oldest period, which has nothing before it', () => {
    const nav = periodNav([oct, nov, dec], dec, oct);
    expect(nav.kind).toBe('past');
    expect(nav.prev).toBeNull();
    expect(nav.next?.id).toBe('nov');
  });

  it('keeps next month open after its stand-in is saved', () => {
    const standIn = upcomingPeriod(dec);
    const jan = period('jan', '2027-01-01', '2027-01-31', 250_000);
    const nav = periodNav([nov, dec, jan], dec, standIn);
    expect(nav.viewed).toBe(jan);
    expect(nav.kind).toBe('future');
    expect(nav.next).toBeNull();
  });

  it('falls back to the current period when the selected one is gone', () => {
    expect(periodNav([dec], dec, period('x', '2020-01-01', '2020-01-31')).viewed).toBe(dec);
  });
});
