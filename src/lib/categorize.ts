// Automatic categories from the note someone types ("starbucks latte" → Coffee).
//
// Runs in the browser on every keystroke, in this order, stopping at the first match:
//   1. Household rules: phrases your household taught the app ("olive garden" → Dining Out).
//   2. The built-in keyword list in keywords.ts.
// A later phase adds an AI step for notes neither of these recognizes.

import { BUILTIN_KEYWORDS } from './keywords';
import type { Category, CategoryRule } from './types';

export interface Suggestion {
  categoryId: string;
  /** 'rule' = a household rule matched; 'keyword' = the built-in list matched. */
  source: 'rule' | 'keyword';
  /** The phrase that matched, normalized. */
  keyword: string;
}

/**
 * Lowercase words separated by single spaces, so "Trader Joe’s – $12.50!" and "trader joes 12 50"
 * compare equal. Accents are dropped (café → cafe), apostrophes vanish (joe's → joes), and "&"
 * and "+" become words (AT&T → at and t, Disney+ → disney plus). Digits stay.
 */
export function normalizeNote(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’‘`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function words(text: string): string[] {
  const normalized = normalizeNote(text);
  return normalized ? normalized.split(' ') : [];
}

/** A note word matches a keyword word exactly or as its plural (movie → movies, taco → tacos). */
function wordMatches(word: string, keywordWord: string): boolean {
  return word === keywordWord || word === `${keywordWord}s` || word === `${keywordWord}es`;
}

/** Where the keyword's words first appear, in order and as whole words, in the note; -1 if not. */
function findPhrase(noteWords: string[], keywordWords: string[]): number {
  if (!keywordWords.length) return -1;
  for (let i = 0; i + keywordWords.length <= noteWords.length; i++) {
    if (keywordWords.every((k, j) => wordMatches(noteWords[i + j], k))) return i;
  }
  return -1;
}

/** Whether a note contains a phrase, by the same whole-word rules categorize() uses. */
export function noteContains(note: string, phrase: string): boolean {
  return findPhrase(words(note), words(phrase)) >= 0;
}

interface BuiltinKeyword {
  keyword: string;
  words: string[];
  /** Name of one of the starting categories. */
  category: string;
}

/** The built-in list, normalized once. When two entries normalize the same, the first wins. */
export const BUILTIN: readonly BuiltinKeyword[] = (() => {
  const byKeyword = new Map<string, BuiltinKeyword>();
  for (const [category, list] of Object.entries(BUILTIN_KEYWORDS)) {
    for (const raw of list) {
      const keyword = normalizeNote(raw);
      if (keyword && !byKeyword.has(keyword)) byKeyword.set(keyword, { keyword, words: keyword.split(' '), category });
    }
  }
  return [...byKeyword.values()];
})();

/**
 * The category a note most likely belongs to, or null if nothing recognizes it.
 *
 * Household rules come first. Among matching rules, the longest phrase wins (it's the most
 * specific), then rules someone set by hand beat ones the AI learned, then the most-used rule.
 * Then the built-in list: the longest keyword wins, and on a tie the one that comes first in the
 * note. Hidden (archived) categories are never suggested. Built-in keywords find their category
 * by name, so renaming a starting category means its built-in keywords stop applying.
 */
export function categorize(note: string, rules: readonly CategoryRule[], categories: readonly Category[]): Suggestion | null {
  const noteWords = words(note);
  if (!noteWords.length) return null;
  const active = categories.filter((c) => !c.archived);
  const activeIds = new Set(active.map((c) => c.id));

  let bestRule: { rule: CategoryRule; keyword: string } | null = null;
  for (const rule of rules) {
    if (!activeIds.has(rule.category_id)) continue;
    const keyword = normalizeNote(rule.keyword);
    if (findPhrase(noteWords, keyword.split(' ')) < 0) continue;
    if (!bestRule || ruleBeats(rule, keyword, bestRule.rule, bestRule.keyword)) bestRule = { rule, keyword };
  }
  if (bestRule) return { categoryId: bestRule.rule.category_id, source: 'rule', keyword: bestRule.keyword };

  const idByName = new Map(active.map((c) => [c.name.trim().toLowerCase(), c.id]));
  let best: { id: string; keyword: string; at: number } | null = null;
  for (const entry of BUILTIN) {
    const id = idByName.get(entry.category.toLowerCase());
    if (!id) continue;
    const at = findPhrase(noteWords, entry.words);
    if (at < 0) continue;
    const longer = !best || entry.keyword.length > best.keyword.length;
    const earlierTie = best && entry.keyword.length === best.keyword.length && at < best.at;
    if (longer || earlierTie) best = { id, keyword: entry.keyword, at };
  }
  return best && { categoryId: best.id, source: 'keyword', keyword: best.keyword };
}

function ruleBeats(a: CategoryRule, aKeyword: string, b: CategoryRule, bKeyword: string): boolean {
  if (aKeyword.length !== bKeyword.length) return aKeyword.length > bKeyword.length;
  if (a.source !== b.source) return a.source === 'manual';
  return a.hits > b.hits;
}

// Words that don't identify a purchase, skipped when suggesting a phrase for a new rule.
const STOPWORDS = new Set(
  'a an the at to for from with w and or of in on by via my our his her their your me us some plus'.split(' '),
);
const FILLER = new Set(
  ('dinner lunch breakfast brunch meal meals food snack snacks drinks stuff things thing misc order ' +
    'purchase payment bill tip fee new monthly weekly today yesterday tonight quick extra another again').split(' '),
);

/**
 * A short phrase from the note worth remembering as a rule, e.g. "Dinner at Olive Garden" →
 * "olive garden". It's the longest run of words that aren't filler, numbers or little words like
 * "at", up to 3 words. The person sees it pre-filled and can edit it before saving.
 */
export function suggestRulePhrase(note: string): string {
  const all = words(note).filter((w) => !/^\d+$/.test(w));
  let best: string[] = [];
  let run: string[] = [];
  for (const word of all) {
    if (STOPWORDS.has(word) || FILLER.has(word)) {
      run = [];
      continue;
    }
    run.push(word);
    if (run.length > best.length) best = [...run];
  }
  return (best.length ? best : all).slice(0, 3).join(' ');
}

/** Normalizes a phrase someone typed for a rule, or explains why it can't be used. */
export function parseRuleKeyword(input: string): { keyword: string } | { error: string } {
  const keyword = normalizeNote(input);
  if (!/[a-z]/.test(keyword)) return { error: 'Use at least one letter.' };
  if (keyword.length < 2) return { error: 'Use at least 2 characters.' };
  if (keyword.length > 40) return { error: 'Keep it to 40 characters or fewer.' };
  return { keyword };
}
