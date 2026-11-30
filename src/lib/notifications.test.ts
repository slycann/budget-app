import { describe, expect, it } from 'vitest';
import { othersAddedText } from './notifications';

describe('othersAddedText', () => {
  it('describes a purchase', () => {
    expect(othersAddedText('Blair', { amount_cents: 1250, note: "Trader Joe's", status: 'spent' })).toBe(
      "Blair added $12.50 · Trader Joe's",
    );
  });

  it('describes a refund without a minus sign', () => {
    expect(othersAddedText('Blair', { amount_cents: -500, note: 'Returned shoes', status: 'spent' })).toBe(
      'Blair added a $5.00 refund · Returned shoes',
    );
  });

  it('describes a planned cost', () => {
    expect(othersAddedText('Blair', { amount_cents: 12000, note: 'Dinner with Sam', status: 'planned' })).toBe(
      'Blair planned $120.00 · Dinner with Sam',
    );
  });

  it('falls back when the member is unknown', () => {
    expect(othersAddedText(undefined, { amount_cents: 100, note: 'Gum', status: 'spent' })).toBe('Someone added $1.00 · Gum');
  });
});
