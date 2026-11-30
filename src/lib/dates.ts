// Date helpers that work on plain 'YYYY-MM-DD' strings, so time zones and daylight saving
// never shift a purchase onto the wrong day. ISO date strings also sort and compare correctly
// as plain strings.

import type { ISODate } from './types';

const DAY_MS = 86_400_000;

/** Today's date in the given IANA time zone, e.g. todayIn('America/New_York') → '2026-11-30'. */
export function todayIn(timeZone: string, now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function toUTC(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * DAY_MS);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

export function monthBounds(date: ISODate): { start: ISODate; end: ISODate } {
  const [y, m] = date.split('-').map(Number);
  return {
    start: fromUTC(Date.UTC(y, m - 1, 1)),
    end: fromUTC(Date.UTC(y, m, 0)), // day 0 of next month = last day of this month
  };
}

const shortFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const weekdayFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** '2026-12-06' → 'Dec 6' */
export function formatShortDate(date: ISODate): string {
  return shortFmt.format(toUTC(date));
}

/** 'Today', 'Yesterday', or 'Sun, Dec 6' */
export function formatDayHeading(date: ISODate, today: ISODate): string {
  const diff = daysBetween(date, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return weekdayFmt.format(toUTC(date));
}

/** A full calendar month → 'December 2026'; anything else → 'Dec 1 – Dec 15'. */
export function periodLabel(start: ISODate, end: ISODate): string {
  const month = monthBounds(start);
  if (month.start === start && month.end === end) return monthFmt.format(toUTC(start));
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}
