// Category helpers: ordering, name checks, colors for new categories, and per-category totals.

import { inPeriod } from './totals';
import type { BudgetPeriod, Category, Entry } from './types';

/** The categories every new household starts with (same as create_household in the migration). */
export const DEFAULT_CATEGORIES: readonly { name: string; color: string; icon: string }[] = [
  { name: 'Groceries', color: '#16a34a', icon: '🛒' },
  { name: 'Dining Out', color: '#ea580c', icon: '🍽️' },
  { name: 'Coffee', color: '#92400e', icon: '☕' },
  { name: 'Transportation', color: '#2563eb', icon: '🚗' },
  { name: 'Gas', color: '#0891b2', icon: '⛽' },
  { name: 'Shopping', color: '#db2777', icon: '🛍️' },
  { name: 'Entertainment', color: '#7c3aed', icon: '🎬' },
  { name: 'Subscriptions', color: '#4f46e5', icon: '🔁' },
  { name: 'Bills & Utilities', color: '#475569', icon: '💡' },
  { name: 'Health', color: '#dc2626', icon: '🩺' },
  { name: 'Personal Care', color: '#c026d3', icon: '💇' },
  { name: 'Household', color: '#65a30d', icon: '🏠' },
  { name: 'Gifts', color: '#e11d48', icon: '🎁' },
  { name: 'Travel', color: '#0284c7', icon: '✈️' },
  { name: 'Other', color: '#6b7280', icon: '📦' },
];

export const FALLBACK_COLOR = '#6b7280';

// Colors for categories people add, in the order they're handed out.
const EXTRA_COLORS = ['#0d9488', '#ca8a04', '#9333ea', '#be123c', '#15803d', '#1d4ed8', '#c2410c', '#0f766e'];

/** "☕ Coffee", or just the name when there's no icon. */
export function categoryText(category: Pick<Category, 'name' | 'icon'>): string {
  return category.icon ? `${category.icon} ${category.name}` : category.name;
}

/** Alphabetical, with "Other" last. */
export function sortCategories<T extends Pick<Category, 'name'>>(list: readonly T[]): T[] {
  const isOther = (c: T) => c.name.trim().toLowerCase() === 'other';
  return [...list].sort((a, b) => Number(isOther(a)) - Number(isOther(b)) || a.name.localeCompare(b.name));
}

/** Why a category name can't be used, or null if it's fine. Names are unique, ignoring case. */
export function categoryNameError(name: string, categories: readonly Category[], exceptId?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Give it a name.';
  if (trimmed.length > 40) return 'Keep the name to 40 characters or fewer.';
  const clash = categories.find((c) => c.id !== exceptId && c.name.trim().toLowerCase() === trimmed.toLowerCase());
  return clash ? `There's already a category called ${clash.name}${clash.archived ? ' (hidden)' : ''}.` : null;
}

/** A color for a new category: the first extra color not in use yet. */
export function nextCategoryColor(categories: readonly Category[]): string {
  const used = new Set(categories.map((c) => c.color?.toLowerCase()));
  return EXTRA_COLORS.find((c) => !used.has(c)) ?? EXTRA_COLORS[categories.length % EXTRA_COLORS.length];
}

/** Key used for entries with no category, or whose category was deleted. */
export const UNCATEGORIZED = 'uncategorized';

/** The breakdown/filter key for an entry: its category id, or UNCATEGORIZED. */
export function categoryKey(entry: Pick<Entry, 'category_id'>, known: ReadonlyMap<string, Category>): string {
  return entry.category_id && known.has(entry.category_id) ? entry.category_id : UNCATEGORIZED;
}

export interface CategoryTotal {
  /** A category id, or UNCATEGORIZED. */
  key: string;
  spent: number;
  planned: number;
  total: number;
}

/**
 * Spent and planned totals per category for the period, biggest first. Uses the same entries as
 * the summary card (only dates inside the period), so the rows add up to its spent and planned
 * totals. Categories with nothing in them are left out.
 */
export function categoryBreakdown(
  entries: readonly Entry[],
  period: Pick<BudgetPeriod, 'start_date' | 'end_date'>,
  known: ReadonlyMap<string, Category>,
): CategoryTotal[] {
  const rows = new Map<string, CategoryTotal>();
  for (const entry of entries) {
    if (!inPeriod(entry.date, period)) continue;
    const key = categoryKey(entry, known);
    const row = rows.get(key) ?? { key, spent: 0, planned: 0, total: 0 };
    if (entry.status === 'spent') row.spent += entry.amount_cents;
    else row.planned += entry.amount_cents;
    row.total = row.spent + row.planned;
    rows.set(key, row);
  }
  return [...rows.values()].filter((r) => r.spent !== 0 || r.planned !== 0).sort((a, b) => b.total - a.total);
}
