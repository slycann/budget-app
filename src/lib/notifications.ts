import { ordinal } from './dates';
import { formatMoney } from './money';
import type { Entry } from './types';

/** "Blair added $12.50 · Trader Joe's", or "… added a $5.00 refund · …" for negative amounts. */
export function othersAddedText(name: string | undefined, entry: Pick<Entry, 'amount_cents' | 'note' | 'status'>): string {
  const who = name?.trim() || 'Someone';
  const amount = formatMoney(Math.abs(entry.amount_cents));
  const what =
    entry.status === 'planned' ? `planned ${amount}` : entry.amount_cents < 0 ? `added a ${amount} refund` : `added ${amount}`;
  return `${who} ${what} · ${entry.note}`;
}

/** After changing the day budget periods start on. */
export function startDayChangedText(day: number): string {
  return day === 1 ? 'Budget periods are calendar months again.' : `Budget periods now start on the ${ordinal(day)}.`;
}
