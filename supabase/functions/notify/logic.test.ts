import { describe, expect, it } from 'vitest';
import { isGone, pushContent, type PushMessage } from './logic';

const message = (over: Partial<PushMessage> = {}): PushMessage => ({
  endpoint: 'https://web.push.apple.com/abc',
  p256dh: 'key',
  auth: 'auth',
  entry_id: 'e1',
  added_by: 'Blair',
  amount_cents: 1250,
  note: "Trader Joe's",
  status: 'spent',
  ...over,
});

describe('pushContent', () => {
  it('says who added what', () => {
    expect(pushContent(message())).toEqual({ title: 'Blair added $12.50', body: "Trader Joe's", tag: 'e1' });
  });

  it('describes refunds and planned costs', () => {
    expect(pushContent(message({ amount_cents: -500 })).title).toBe('Blair added a $5.00 refund');
    expect(pushContent(message({ amount_cents: 123456, status: 'planned' })).title).toBe('Blair planned $1,234.56');
  });

  it('copes with a member whose name is missing', () => {
    expect(pushContent(message({ added_by: null })).title).toBe('Someone added $12.50');
  });

  it('has its own words for a test', () => {
    const test = message({ entry_id: null, added_by: null, amount_cents: null, note: null, status: null });
    expect(pushContent(test).title).toBe('Notifications are working');
  });
});

describe('isGone', () => {
  it('only gives up on a device when the push service says it is gone', () => {
    expect([404, 410].every(isGone)).toBe(true);
    expect([201, 400, 403, 429, 500].some(isGone)).toBe(false);
  });
});
