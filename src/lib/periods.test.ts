import { describe, expect, it } from 'vitest';
import {
  cycleBounds,
  cycleDay,
  isSaved,
  NEXT_PERIOD_ID,
  periodKind,
  periodNav,
  periodTimeline,
  planStartDay,
  sameRange,
  upcomingPeriod,
  upsertPeriod,
} from './periods';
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

const range = (start_date: string, end_date: string) => ({ start_date, end_date });

describe('cycleBounds', () => {
  it('is the calendar month for the 1st', () => {
    expect(cycleBounds('2026-12-07', 1)).toEqual(range('2026-12-01', '2026-12-31'));
    expect(cycleBounds('2028-02-29', 1)).toEqual(range('2028-02-01', '2028-02-29'));
  });

  it('runs from the start day to the day before it next month', () => {
    expect(cycleBounds('2026-12-07', 15)).toEqual(range('2026-11-15', '2026-12-14'));
    expect(cycleBounds('2026-12-15', 15)).toEqual(range('2026-12-15', '2027-01-14'));
    expect(cycleBounds('2027-01-03', 15)).toEqual(range('2026-12-15', '2027-01-14'));
    expect(cycleBounds('2028-02-10', 28)).toEqual(range('2028-01-28', '2028-02-27'));
  });
});

describe('cycleDay', () => {
  it('is the day after the period ends', () => {
    expect(cycleDay(dec)).toBe(1);
    expect(cycleDay(range('2026-12-01', '2026-12-14'))).toBe(15);
    expect(cycleDay(range('2026-12-15', '2027-01-14'))).toBe(15);
  });

  it('falls back to the 1st after the 28th–30th', () => {
    expect(cycleDay(range('2026-12-01', '2026-12-28'))).toBe(1);
    expect(cycleDay(range('2026-11-01', '2026-11-29'))).toBe(1);
  });
});

describe('upcomingPeriod', () => {
  it('is the next calendar month at the current amount', () => {
    expect(upcomingPeriod(dec)).toEqual(period(NEXT_PERIOD_ID, '2027-01-01', '2027-01-31'));
    expect(upcomingPeriod(period('jan', '2028-01-01', '2028-01-31')).end_date).toBe('2028-02-29');
  });

  it('follows the cycle the current period ends on', () => {
    expect(upcomingPeriod(period('p', '2026-12-01', '2026-12-15'))).toMatchObject(range('2026-12-16', '2027-01-15'));
    expect(upcomingPeriod(period('p', '2026-11-15', '2026-12-14'))).toMatchObject(range('2026-12-15', '2027-01-14'));
  });

  it('after the 28th–30th, covers the rest of that month', () => {
    expect(upcomingPeriod(period('p', '2026-12-01', '2026-12-28'))).toMatchObject(range('2026-12-29', '2026-12-31'));
  });
});

describe('planStartDay', () => {
  const today = '2026-12-07';

  it('ends the current period early when the new cycle starts later in the month', () => {
    expect(planStartDay(dec, today, 15)).toEqual({
      unchanged: false,
      closed: null,
      current: range('2026-12-01', '2026-12-14'),
      next: range('2026-12-15', '2027-01-14'),
    });
    expect(planStartDay(dec, today, 10)).toMatchObject({ closed: null, current: range('2026-12-01', '2026-12-09') });
  });

  it('closes the current period when the new cycle started after it did', () => {
    expect(planStartDay(range('2026-11-15', '2026-12-14'), today, 1)).toEqual({
      unchanged: false,
      closed: range('2026-11-15', '2026-11-30'),
      current: range('2026-12-01', '2026-12-31'),
      next: range('2027-01-01', '2027-01-31'),
    });
  });

  it("starts a new period today when today's day is picked", () => {
    expect(planStartDay(dec, today, 7)).toEqual({
      unchanged: false,
      closed: range('2026-12-01', '2026-12-06'),
      current: range('2026-12-07', '2027-01-06'),
      next: range('2027-01-07', '2027-02-06'),
    });
  });

  it('changes nothing when periods already start on that day', () => {
    expect(planStartDay(dec, today, 1)).toMatchObject({ unchanged: true, current: dec });
    // Part-way through switching to the 15th: Dec 1 – Dec 14 already ends where the cycle does.
    expect(planStartDay(range('2026-12-01', '2026-12-14'), today, 15)).toMatchObject({ unchanged: true });
  });

  it('never makes a period longer than a month', () => {
    for (let day = 1; day <= 28; day++) {
      for (const current of [dec, range('2026-11-15', '2026-12-14'), range('2026-12-07', '2027-01-06')]) {
        const plan = planStartDay(current, today, day);
        expect(plan.current.start_date <= today && today <= plan.current.end_date).toBe(true);
        expect(plan.current.end_date <= cycleBounds(today, day).end_date).toBe(true);
        expect(plan.current.start_date >= cycleBounds(today, day).start_date).toBe(true);
      }
    }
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
