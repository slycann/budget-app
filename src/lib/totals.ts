import { daysBetween } from './dates';
import type { BudgetPeriod, Entry, ISODate } from './types';

export interface Totals {
  budget: number;
  /** Sum of 'spent' entries in the period. Refunds (negative amounts) reduce it. */
  spent: number;
  /** Sum of 'planned' entries in the period. */
  held: number;
  /** budget − spent */
  remaining: number;
  /** budget − spent − held */
  available: number;
  /** Days left in the period, counting today. 0 once the period is over. */
  daysLeft: number;
  /** available ÷ daysLeft, rounded to the cent. null when no days are left. */
  dailyPace: number | null;
}

type PeriodLike = Pick<BudgetPeriod, 'start_date' | 'end_date' | 'amount_cents'>;
type EntryLike = Pick<Entry, 'status' | 'amount_cents' | 'date'>;

/**
 * Widths (in %) of the progress bar's two filled segments: what's spent, then what's planned.
 * They never add up to more than 100.
 */
export function barSegments({ budget, spent, held }: Pick<Totals, 'budget' | 'spent' | 'held'>) {
  if (budget <= 0) return { spentPct: spent > 0 ? 100 : 0, plannedPct: 0 };
  const clamp = (n: number, max = 100) => Math.min(max, Math.max(0, n));
  const spentPct = clamp((spent / budget) * 100);
  const plannedPct = clamp((held / budget) * 100, 100 - spentPct);
  return { spentPct, plannedPct };
}

export function inPeriod(date: ISODate, period: Pick<BudgetPeriod, 'start_date' | 'end_date'>): boolean {
  return date >= period.start_date && date <= period.end_date;
}

export function computeTotals(period: PeriodLike, entries: EntryLike[], today: ISODate): Totals {
  let spent = 0;
  let held = 0;
  for (const entry of entries) {
    if (!inPeriod(entry.date, period)) continue;
    if (entry.status === 'spent') spent += entry.amount_cents;
    else held += entry.amount_cents;
  }

  const remaining = period.amount_cents - spent;
  const available = remaining - held;

  let daysLeft: number;
  if (today < period.start_date) daysLeft = daysBetween(period.start_date, period.end_date) + 1;
  else if (today > period.end_date) daysLeft = 0;
  else daysLeft = daysBetween(today, period.end_date) + 1;

  return {
    budget: period.amount_cents,
    spent,
    held,
    remaining,
    available,
    daysLeft,
    dailyPace: daysLeft > 0 ? Math.round(available / daysLeft) : null,
  };
}
