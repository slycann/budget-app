// Spreadsheet export: entries as CSV that Excel, Numbers and Google Sheets open directly.

import { LABELS } from './labels';
import type { Category, Entry, ISODate } from './types';

export interface CsvNames {
  categories: ReadonlyMap<string, Pick<Category, 'name'>>;
  /** user id → display name. People who have left the household come out blank. */
  people: ReadonlyMap<string, string>;
}

const HEADER = ['Date', 'Type', 'Note', 'Category', 'Amount', 'Planned amount', 'Added by', ...LABELS.map((l) => l.name)];

/** 6412 → "64.12", -2500 → "-25.00". Plain numbers, so spreadsheets can add them up. */
export function centsToDecimal(cents: number): string {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * One CSV cell. Text that starts like a formula (=, +, -, @) gets a leading apostrophe, so a
 * note such as "=HYPERLINK(…)" shows as text instead of running in the spreadsheet.
 */
function cell(value: string, isText: boolean): string {
  let v = value;
  if (isText && /^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Oldest first, so the file reads like a ledger. */
export function entriesToCsv(entries: Entry[], { categories, people }: CsvNames): string {
  const rows = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date) || Date.parse(a.created_at) - Date.parse(b.created_at))
    .map((e) => {
      const type = e.status === 'planned' ? 'Planned' : e.amount_cents < 0 ? 'Refund' : 'Spent';
      const category = e.category_id ? (categories.get(e.category_id)?.name ?? '') : '';
      return [
        cell(e.date, false),
        cell(type, true),
        cell(e.note, true),
        cell(category, true),
        cell(centsToDecimal(e.amount_cents), false),
        cell(e.planned_amount_cents === null ? '' : centsToDecimal(e.planned_amount_cents), false),
        cell(people.get(e.created_by) ?? '', true),
        ...LABELS.map((l) => (e[l.key] ? 'Yes' : '')),
      ].join(',');
    });
  // The byte-order mark tells Excel the file is UTF-8, so emoji and accents come through.
  return '﻿' + [HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}

/** "budget-2026-12-01-to-2026-12-31.csv", or "budget-all-2026-12-07.csv" for everything. */
export function csvFileName(range: { start_date: ISODate; end_date: ISODate } | 'all', today: ISODate): string {
  return range === 'all' ? `budget-all-${today}.csv` : `budget-${range.start_date}-to-${range.end_date}.csv`;
}
