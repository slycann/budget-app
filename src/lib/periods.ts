// Budget periods over time: the ones you can step through with ‹ ›, oldest first.
// A period row exists only for months someone opened the app in (ensure_current_period creates it),
// so months nobody opened are skipped. One period ahead is always available, so planned costs dated
// next month have somewhere to show up and next month's budget can be set early.

import { addDays, monthBounds } from './dates';
import type { BudgetPeriod } from './types';

/** The id of the next period while nobody has saved it yet. Saving its budget creates the row. */
export const NEXT_PERIOD_ID = 'next';

export type PeriodKind = 'past' | 'current' | 'future';

type Range = Pick<BudgetPeriod, 'start_date' | 'end_date'>;

/**
 * The period after the current one, as the app would create it when that day comes: the rest of
 * the calendar month after the current period ends, with the current budget amount.
 */
export function upcomingPeriod(current: BudgetPeriod): BudgetPeriod {
  const start = addDays(current.end_date, 1);
  return {
    id: NEXT_PERIOD_ID,
    household_id: current.household_id,
    start_date: start,
    end_date: monthBounds(start).end,
    amount_cents: current.amount_cents,
  };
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
