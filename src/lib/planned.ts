// Planned costs: money you expect to spend (dinner with friends in two weeks). They count toward
// the "available" total until they happen, and then get marked as spent with the real amount.

import { inPeriod } from './totals';
import type { BudgetPeriod, Entry, EntryPatch, ISODate } from './types';

type PeriodRange = Pick<BudgetPeriod, 'start_date' | 'end_date'>;

/** Soonest first. */
function byDate(a: Entry, b: Entry): number {
  return a.date.localeCompare(b.date) || Date.parse(a.created_at) - Date.parse(b.created_at);
}

/**
 * upcoming: planned costs from today to the end of this period.
 * overdue: planned costs whose date has passed and that still need a decision: did it happen
 *          (mark spent), move the date, or delete it. For the current period that includes ones
 *          left over from earlier periods (includeEarlier); a past period shows only its own.
 */
export function plannedGroups(entries: Entry[], period: PeriodRange, today: ISODate, includeEarlier = true) {
  const planned = entries
    .filter((e) => e.status === 'planned' && e.date <= period.end_date && (includeEarlier || e.date >= period.start_date))
    .sort(byDate);
  return {
    overdue: planned.filter((e) => e.date < today),
    upcoming: planned.filter((e) => e.date >= today && inPeriod(e.date, period)),
  };
}

/** Turns a planned cost into a purchase, keeping the original estimate for comparison. */
export function markSpentPatch(entry: Pick<Entry, 'amount_cents'>, actualCents: number, date: ISODate): EntryPatch {
  return { status: 'spent', amount_cents: actualCents, planned_amount_cents: entry.amount_cents, date };
}

/** Default expected date for a new planned cost: the last day of the period ("sometime this month"). */
export function defaultPlannedDate(period: PeriodRange, today: ISODate): ISODate {
  return today > period.end_date ? today : period.end_date;
}
