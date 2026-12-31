import { describe, expect, it } from 'vitest';
import { centsToDecimal, csvFileName, entriesToCsv } from './csv';
import type { Entry } from './types';

let seq = 0;
const make = (patch: Partial<Entry>): Entry => ({
  id: `e${++seq}`,
  household_id: 'h',
  status: 'spent',
  amount_cents: 1000,
  planned_amount_cents: null,
  note: 'x',
  date: '2026-12-01',
  category_id: null,
  category_source: null,
  is_gift: false,
  is_travel: false,
  created_by: 'a',
  created_at: `2026-12-01T00:00:${String(seq).padStart(2, '0')}Z`,
  updated_at: '2026-12-01T00:00:00Z',
  ...patch,
});

const names = {
  categories: new Map([['groceries', { name: 'Groceries' }]]),
  people: new Map([['a', 'Alex']]),
};

const lines = (csv: string) => csv.replace(/^﻿/, '').trimEnd().split('\r\n');

describe('centsToDecimal', () => {
  it('writes plain numbers with two decimals', () => {
    expect(centsToDecimal(6412)).toBe('64.12');
    expect(centsToDecimal(5)).toBe('0.05');
    expect(centsToDecimal(-2500)).toBe('-25.00');
    expect(centsToDecimal(123_456_789)).toBe('1234567.89');
  });
});

describe('entriesToCsv', () => {
  it('starts with a byte-order mark and a header row, and lists entries oldest first', () => {
    const csv = entriesToCsv(
      [
        make({ date: '2026-12-06', note: "Trader Joe's", amount_cents: 6412, category_id: 'groceries' }),
        make({ date: '2026-12-03', note: 'Shell gas', amount_cents: 4210, created_by: 'gone' }),
      ],
      names,
    );
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines(csv)).toEqual([
      'Date,Type,Note,Category,Amount,Planned amount,Added by,Gift,Travel',
      '2026-12-03,Spent,Shell gas,,42.10,,,,',
      "2026-12-06,Spent,Trader Joe's,Groceries,64.12,,Alex,,",
    ]);
  });

  it('marks refunds and planned costs, and keeps the original estimate', () => {
    const csv = entriesToCsv(
      [
        make({ note: 'Returned shoes', amount_cents: -2500 }),
        make({ status: 'planned', note: 'Concert', amount_cents: 11_000 }),
        make({ note: 'Dinner', amount_cents: 9500, planned_amount_cents: 12_000 }),
      ],
      names,
    );
    expect(lines(csv).slice(1)).toEqual([
      '2026-12-01,Refund,Returned shoes,,-25.00,,Alex,,',
      '2026-12-01,Planned,Concert,,110.00,,Alex,,',
      '2026-12-01,Spent,Dinner,,95.00,120.00,Alex,,',
    ]);
  });

  it('marks gifts and travel without changing the type or amount', () => {
    const csv = entriesToCsv(
      [make({ note: 'Scarf for Mom', amount_cents: 3800, is_gift: true }), make({ note: 'Hotel', is_travel: true })],
      names,
    );
    expect(lines(csv).slice(1)).toEqual([
      '2026-12-01,Spent,Scarf for Mom,,38.00,,Alex,Yes,',
      '2026-12-01,Spent,Hotel,,10.00,,Alex,,Yes',
    ]);
  });

  it('quotes commas, quotes and line breaks', () => {
    const csv = entriesToCsv([make({ note: 'Dinner, drinks & "dessert"\nfor 4' })], names);
    expect(csv).toContain('"Dinner, drinks & ""dessert""\nfor 4"');
  });

  it('stops notes from running as spreadsheet formulas', () => {
    const csv = entriesToCsv([make({ note: '=HYPERLINK("http://x")' }), make({ note: '+1 snacks' }), make({ note: '@home' })], names);
    const notes = lines(csv).slice(1).map((l) => l.split(',')[2]);
    expect(notes).toEqual([`"'=HYPERLINK(""http://x"")"`, "'+1 snacks", "'@home"]);
  });

  it('is just the header when there is nothing to export', () => {
    expect(lines(entriesToCsv([], names))).toEqual(['Date,Type,Note,Category,Amount,Planned amount,Added by,Gift,Travel']);
  });
});

describe('csvFileName', () => {
  it('names the file after the period, or the day for everything', () => {
    expect(csvFileName({ start_date: '2026-12-01', end_date: '2026-12-31' }, '2026-12-07')).toBe('budget-2026-12-01-to-2026-12-31.csv');
    expect(csvFileName('all', '2026-12-07')).toBe('budget-all-2026-12-07.csv');
  });
});
