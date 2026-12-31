// The checkboxes that label an entry. A label never changes the budget math or the category; it
// just makes the entry easy to spot. Each one is a true/false column on entries, so adding another
// means a migration, a field in types.ts, and a line here.

import type { Entry } from './types';

export type LabelKey = 'is_gift' | 'is_travel';
export type Labels = Pick<Entry, LabelKey>;

export const LABELS: readonly { key: LabelKey; name: string; icon: string }[] = [
  { key: 'is_gift', name: 'Gift', icon: '🎁' },
  { key: 'is_travel', name: 'Travel', icon: '✈️' },
];

export const NO_LABELS: Labels = { is_gift: false, is_travel: false };

/** The labels that are on, in the order they're listed above. */
export const labelsOn = (labels: Labels) => LABELS.filter((l) => labels[l.key]);
