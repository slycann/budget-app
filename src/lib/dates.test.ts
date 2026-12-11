import { describe, expect, it } from 'vitest';
import { addDays, dateFromParts, daysBetween, formatDayHeading, formatShortDate, monthBounds, ordinal, periodLabel, todayIn } from './dates';

describe('todayIn', () => {
  // 03:00 UTC on Dec 1 is still the evening of Nov 30 in New York
  const instant = new Date('2026-12-01T03:00:00Z');

  it('uses the given time zone, not UTC', () => {
    expect(todayIn('America/New_York', instant)).toBe('2026-11-30');
    expect(todayIn('UTC', instant)).toBe('2026-12-01');
    expect(todayIn('Asia/Tokyo', instant)).toBe('2026-12-01');
  });
});

describe('addDays / daysBetween', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('handles leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('is not thrown off by daylight saving changes', () => {
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
    expect(daysBetween('2026-11-01', '2026-11-30')).toBe(29);
  });

  it('is negative when b is earlier', () => {
    expect(daysBetween('2026-12-10', '2026-12-07')).toBe(-3);
  });
});

describe('monthBounds', () => {
  it('returns the first and last day of the month', () => {
    expect(monthBounds('2026-12-15')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(monthBounds('2028-02-10')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(monthBounds('2026-04-30')).toEqual({ start: '2026-04-01', end: '2026-04-30' });
  });
});

describe('labels', () => {
  it('formats short dates', () => {
    expect(formatShortDate('2026-12-06')).toBe('Dec 6');
  });

  it('names today and yesterday', () => {
    expect(formatDayHeading('2026-12-07', '2026-12-07')).toBe('Today');
    expect(formatDayHeading('2026-12-06', '2026-12-07')).toBe('Yesterday');
    expect(formatDayHeading('2026-12-04', '2026-12-07')).toBe('Fri, Dec 4');
  });

  it('names a full month, or shows a range', () => {
    expect(periodLabel('2026-12-01', '2026-12-31')).toBe('December 2026');
    expect(periodLabel('2026-12-01', '2026-12-15')).toBe('Dec 1 – Dec 15, 2026');
    expect(periodLabel('2026-12-15', '2027-01-14')).toBe('Dec 15 – Jan 14, 2027');
  });
});

describe('dateFromParts', () => {
  it('rolls months over into other years', () => {
    expect(dateFromParts(2026, 11, 15)).toBe('2026-12-15');
    expect(dateFromParts(2026, 12, 15)).toBe('2027-01-15');
    expect(dateFromParts(2027, -1, 15)).toBe('2026-12-15');
  });
});

describe('ordinal', () => {
  it('adds st, nd, rd or th', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 28].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '28th',
    ]);
  });
});
