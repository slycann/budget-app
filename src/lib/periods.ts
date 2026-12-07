// Budget periods over time: the ones you can step through with ‹ ›, oldest first.
// A period row exists only for months someone opened the app in (ensure_current_period creates it),
// so months nobody opened are skipped. One period ahead is always available, so planned costs dated
// next month have somewhere to show up and next month's budget can be set early.
//
// Periods run monthly from a start day, the 1st (calendar months) unless the household picks
// another day up to the 28th. There's no setting for it: the day is read from the periods, since
// each one starts the day after the previous one ends. These helpers mirror the database functions
// in supabase/migrations/20261206000000_period_cycle.sql.

import { addDays, dateFromParts } from './dates';
import type { BudgetPeriod, ISODate } from './types';

/** The id of the next period while nobody has saved it yet. Saving its budget creates the row. */
export const NEXT_PERIOD_ID = 'next';

export type PeriodKind = 'past' | 'current' | 'future';

export type Range = Pick<BudgetPeriod, 'start_date' | 'end_date'>;

/** The latest day periods can start on: every month has a 28th. */
export const LAST_START_DAY = 28;

/** The period containing `date` when periods start on `day` (1–28) of each month. */
export function cycleBounds(date: ISODate, day: number): Range {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  // Zero-based month the period starts in: this one, or the one before.
  const startMonth = dayOfMonth >= day ? month - 1 : month - 2;
  return {
    start_date: dateFromParts(year, startMonth, day),
    end_date: addDays(dateFromParts(year, startMonth + 1, day), -1),
  };
}

/**
 * The day periods start on, read from a period: the day after it ends (the 1st after a calendar
 * month). After a period ending on the 28th–30th it's the 1st, as in the database.
 */
export function cycleDay(period: Range): number {
  const day = Number(addDays(period.end_date, 1).slice(8));
  return day > LAST_START_DAY ? 1 : day;
}

/**
 * The period after the current one, as the app would create it when that day comes: from the day
 * after the current one ends to the end of that cycle period, with the current budget amount.
 */
export function upcomingPeriod(current: BudgetPeriod): BudgetPeriod {
  const start = addDays(current.end_date, 1);
  return {
    id: NEXT_PERIOD_ID,
    household_id: current.household_id,
    start_date: start,
    end_date: cycleBounds(start, cycleDay(current)).end_date,
    amount_cents: current.amount_cents,
  };
}

export interface StartDayPlan {
  /** Periods already start on that day. */
  unchanged: boolean;
  /** The current period, cut short, when the new cycle's period started after it did. */
  closed: Range | null;
  /** The period containing today afterwards. */
  current: Range;
  /** The one after it. */
  next: Range;
}

/**
 * What changing the start day to `day` does today (set_period_start_day in the database):
 *   * If the new cycle's period containing today started after the current period did, the current
 *     one closes the day before, and the new cycle's period starts.
 *     On Dec 7, Nov 15 – Dec 14 → the 1st: Nov 15 – Nov 30 closes, then Dec 1 – Dec 31.
 *   * Otherwise the current period keeps its start and ends where the new cycle's period ends.
 *     On Dec 7, Dec 1 – Dec 31 → the 15th: Dec 1 – Dec 14, then Dec 15 – Jan 14.
 * Either way no period runs longer than a month.
 */
export function planStartDay(current: Range, today: ISODate, day: number): StartDayPlan {
  const target = cycleBounds(today, day);
  if (target.end_date === current.end_date && target.start_date <= current.start_date) {
    return { unchanged: true, closed: null, current, next: cycleBounds(addDays(current.end_date, 1), day) };
  }
  const next = cycleBounds(addDays(target.end_date, 1), day);
  if (target.start_date > current.start_date) {
    return {
      unchanged: false,
      closed: { start_date: current.start_date, end_date: addDays(target.start_date, -1) },
      current: target,
      next,
    };
  }
  return { unchanged: false, closed: null, current: { start_date: current.start_date, end_date: target.end_date }, next };
}

/**
 * Every period you can look at, oldest first: saved periods up to the current one, then the next
 * one (saved, or the stand-in from upcomingPeriod). `current` wins over its copy in `saved`.
 */
export function periodTimeline(saved: BudgetPeriod[], current: BudgetPeriod): BudgetPeriod[] {
  const others = saved.filter((p) => p.id !== current.id).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const earlier = others.filter((p) => p.end_date < current.start_date);
  const next = others.find((p) => p.start_date > current.end_date) ?? upcomingPeriod(current);
  return [...earlier, current, next];
}

export function periodKind(period: BudgetPeriod, current: BudgetPeriod): PeriodKind {
  if (period.id === current.id) return 'current';
  return period.start_date > current.end_date ? 'future' : 'past';
}

export function isSaved(period: BudgetPeriod): boolean {
  return period.id !== NEXT_PERIOD_ID;
}

export function sameRange(a: Range, b: Range): boolean {
  return a.start_date === b.start_date && a.end_date === b.end_date;
}

/** Adds or replaces a period in a list kept in date order. */
export function upsertPeriod(list: BudgetPeriod[], period: BudgetPeriod): BudgetPeriod[] {
  return [...list.filter((p) => p.id !== period.id), period].sort((a, b) => a.start_date.localeCompare(b.start_date));
}

export interface PeriodNav {
  /** The period on screen. */
  viewed: BudgetPeriod;
  kind: PeriodKind;
  prev: BudgetPeriod | null;
  next: BudgetPeriod | null;
}

/**
 * Where you are in the timeline. `selected` is matched by its dates, not its id, so next month
 * stays open when its stand-in gets saved (and gets a real id). Anything not found means the
 * current period.
 */
export function periodNav(saved: BudgetPeriod[], current: BudgetPeriod, selected: Range | null): PeriodNav {
  const timeline = periodTimeline(saved, current);
  let index = selected ? timeline.findIndex((p) => sameRange(p, selected)) : -1;
  if (index < 0) index = timeline.indexOf(current);
  const viewed = timeline[index];
  return { viewed, kind: periodKind(viewed, current), prev: timeline[index - 1] ?? null, next: timeline[index + 1] ?? null };
}
