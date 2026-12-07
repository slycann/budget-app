import { describe, expect, it } from 'vitest';
import { centsToInput, formatCentsEntry, formatMoney, parseMoney } from './money';

describe('parseMoney', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12.50', 1250],
    ['12.', 1200],
    ['.99', 99],
    ['0.07', 7],
    ['$1,234.56', 123456],
    [' 5 ', 500],
    ['0', 0],
  ])('%j → %i cents', (input, cents) => {
    expect(parseMoney(input)).toBe(cents);
  });

  it.each(['', '.', 'abc', '12.345', '-5', '1.2.3', '$', '12a'])('rejects %j', (input) => {
    expect(parseMoney(input)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('formats dollars and cents with separators', () => {
    expect(formatMoney(115760)).toBe('$1,157.60');
    expect(formatMoney(5)).toBe('$0.05');
    expect(formatMoney(0)).toBe('$0.00');
  });

  it('formats negatives (overspending, refunds)', () => {
    expect(formatMoney(-575)).toBe('-$5.75');
  });
});

describe('centsToInput', () => {
  it('pre-fills an input without a currency sign', () => {
    expect(centsToInput(1250)).toBe('12.50');
    expect(centsToInput(-1250)).toBe('12.50');
  });
});

describe('formatCentsEntry', () => {
  it('reads the digits typed so far as cents', () => {
    expect(['2', '23', '236', '2367'].map(formatCentsEntry)).toEqual(['0.02', '0.23', '2.36', '23.67']);
  });

  it('keeps working when its own output is typed into: another digit, or a delete', () => {
    expect(formatCentsEntry('23.67' + '8')).toBe('236.78');
    expect(formatCentsEntry('23.6')).toBe('2.36');
    expect(formatCentsEntry('0.0')).toBe('');
  });

  it('adds thousands separators and ignores $, commas, points and spaces', () => {
    expect(formatCentsEntry('200000')).toBe('2,000.00');
    expect(formatCentsEntry('$1,234.56')).toBe('1,234.56');
    expect(formatCentsEntry('12 34')).toBe('12.34');
  });

  it('shows nothing for no digits or only zeros, and drops leading zeros', () => {
    expect(formatCentsEntry('')).toBe('');
    expect(formatCentsEntry('000')).toBe('');
    expect(formatCentsEntry('0005')).toBe('0.05');
  });

  it('stops at 9 digits ($9,999,999.99)', () => {
    expect(formatCentsEntry('9999999999')).toBe('9,999,999.99');
  });

  it('round-trips with parseMoney and centsToInput', () => {
    for (const cents of [5, 99, 100, 2367, 200_000, 123_456_789]) {
      expect(parseMoney(formatCentsEntry(String(cents)))).toBe(cents);
      expect(formatCentsEntry(centsToInput(cents))).toBe(formatCentsEntry(String(cents)));
    }
  });
});
