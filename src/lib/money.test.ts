import { describe, expect, it } from 'vitest';
import { centsToInput, formatMoney, parseMoney } from './money';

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
