import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from './categories';
import { categorize, noteContains, normalizeNote, parseRuleKeyword, suggestRulePhrase } from './categorize';
import { BUILTIN_KEYWORDS } from './keywords';
import type { Category, CategoryRule } from './types';

// The starting categories every household gets.
const NAMES = DEFAULT_CATEGORIES.map((c) => c.name);
const category = (name: string, archived = false): Category => ({
  id: `id-${name}`,
  household_id: 'h',
  name,
  color: null,
  icon: null,
  archived,
});
const CATEGORIES = NAMES.map((name) => category(name));
const nameOf = (id: string | undefined) => (id ? id.replace(/^id-/, '') : null);

const rule = (keyword: string, name: string, source: CategoryRule['source'] = 'manual', hits = 0): CategoryRule => ({
  household_id: 'h',
  keyword,
  category_id: `id-${name}`,
  source,
  hits,
  updated_at: '2026-12-01T00:00:00Z',
});

describe('normalizeNote', () => {
  it.each([
    ['Trader Joe’s', 'trader joes'],
    ["TRADER JOE'S", 'trader joes'],
    ['Café au lait', 'cafe au lait'],
    ['AT&T', 'at and t'],
    ['Disney+', 'disney plus'],
    ['  Lunch -- $12.50!! ', 'lunch 12 50'],
    ['Chick-fil-A', 'chick fil a'],
    ['', ''],
  ])('%j → %j', (input, expected) => {
    expect(normalizeNote(input)).toBe(expected);
  });
});

describe('the built-in keyword list', () => {
  it('only uses starting category names', () => {
    for (const name of Object.keys(BUILTIN_KEYWORDS)) expect(NAMES).toContain(name);
  });

  it('never sends the same keyword to two categories', () => {
    const seen = new Map<string, string>();
    const conflicts: string[] = [];
    for (const [name, list] of Object.entries(BUILTIN_KEYWORDS)) {
      for (const raw of list) {
        const keyword = normalizeNote(raw);
        const other = seen.get(keyword);
        if (other && other !== name) conflicts.push(`${keyword}: ${other} / ${name}`);
        seen.set(keyword, name);
      }
    }
    expect(conflicts).toEqual([]);
  });
});

describe('categorize with the built-in list', () => {
  it.each([
    // The check from PLAN.md
    ['starbucks latte', 'Coffee'],
    // Groceries
    ["Trader Joe's", 'Groceries'],
    ['TRADER JOES run', 'Groceries'],
    ['Whole Foods', 'Groceries'],
    ['costco', 'Groceries'],
    ['groceries', 'Groceries'],
    ['Farmers market', 'Groceries'],
    // Longer phrases beat shorter ones
    ['Costco gas', 'Gas'],
    ['gas bill', 'Bills & Utilities'],
    ['Uber Eats', 'Dining Out'],
    ['Amazon Prime renewal', 'Subscriptions'],
    ['birthday gift for Mia', 'Gifts'],
    // Gas
    ['gas', 'Gas'],
    ['Shell $45.20', 'Gas'],
    // Dining out
    ['Dinner with Sam & Jo', 'Dining Out'],
    ['lunch', 'Dining Out'],
    ['Chipotle', 'Dining Out'],
    ["McDonald's", 'Dining Out'],
    ['Chick-fil-A', 'Dining Out'],
    ['tacos', 'Dining Out'],
    ['DoorDash', 'Dining Out'],
    ['ubereats order', 'Dining Out'],
    // Coffee
    ['coffee', 'Coffee'],
    ['Café au lait', 'Coffee'],
    ['boba with Mia', 'Coffee'],
    ['Dunkin', 'Coffee'],
    // Getting around
    ['Uber', 'Transportation'],
    ['Lyft to airport', 'Transportation'],
    ['parking meter', 'Transportation'],
    ['tolls', 'Transportation'],
    ['oil change', 'Transportation'],
    // Shopping, fun, subscriptions
    ['Amazon', 'Shopping'],
    ['Target', 'Shopping'],
    ['new shoes', 'Shopping'],
    ['H&M', 'Shopping'],
    ['movie tickets', 'Entertainment'],
    ['Movies', 'Entertainment'],
    ['concert', 'Entertainment'],
    ['Netflix', 'Subscriptions'],
    ['Spotify family plan', 'Subscriptions'],
    ['Disney+', 'Subscriptions'],
    // Bills
    ['Rent', 'Bills & Utilities'],
    ['Electric bill Dec', 'Bills & Utilities'],
    ['Comcast internet', 'Bills & Utilities'],
    ['AT&T', 'Bills & Utilities'],
    ['T-Mobile', 'Bills & Utilities'],
    // Health and personal care
    ['CVS', 'Health'],
    ['dentist copay', 'Health'],
    ['Walgreens prescription', 'Health'],
    ['gym membership', 'Health'],
    ['haircut', 'Personal Care'],
    ['Nail salon', 'Personal Care'],
    ['Sephora', 'Personal Care'],
    // Home
    ['Home Depot', 'Household'],
    ['paper towels and dish soap', 'Household'],
    ['dog food', 'Household'],
    // Gifts and travel
    ['flowers for mom', 'Gifts'],
    ['bday present for Mia', 'Gifts'],
    ['Hotel in Denver', 'Travel'],
    ['Airbnb deposit', 'Travel'],
    ['flight to Chicago', 'Travel'],
    // Equal lengths: whichever comes first in the note
    ['taxi to cafe', 'Transportation'],
    ['cafe then taxi', 'Coffee'],
    // Nothing recognizable
    ['Olive Garden', null],
    ['Venmo Alex', null],
    ['misc', null],
    ['subway', null],
    ['$12.50', null],
    ['', null],
    // Whole words only
    ['gasket', null],
    ['Targeted ad', null],
    ['cabinet hinges', null],
  ])('%j → %s', (note, expected) => {
    expect(nameOf(categorize(note, [], CATEGORIES)?.categoryId)).toBe(expected);
  });

  it('reports the source and the matched keyword', () => {
    expect(categorize('Starbucks latte', [], CATEGORIES)).toEqual({
      categoryId: 'id-Coffee',
      source: 'keyword',
      keyword: 'starbucks',
    });
  });

  it('skips hidden categories', () => {
    const cats = CATEGORIES.map((c) => (c.name === 'Coffee' ? { ...c, archived: true } : c));
    expect(categorize('latte', [], cats)).toBeNull();
  });

  it('finds categories by name, ignoring case', () => {
    const cats = CATEGORIES.map((c) => (c.name === 'Coffee' ? { ...c, name: 'coffee ' } : c));
    expect(categorize('latte', [], cats)?.categoryId).toBe('id-Coffee');
  });

  it("can't use a starting category that was renamed", () => {
    const cats = CATEGORIES.map((c) => (c.name === 'Dining Out' ? { ...c, name: 'Restaurants' } : c));
    expect(categorize('Chipotle', [], cats)).toBeNull();
  });
});

describe('categorize with household rules', () => {
  it('uses rules before the built-in list', () => {
    const result = categorize('Costco run', [rule('costco', 'Household')], CATEGORIES);
    expect(result).toEqual({ categoryId: 'id-Household', source: 'rule', keyword: 'costco' });
  });

  it('prefers the longest matching rule', () => {
    const rules = [rule('olive', 'Groceries'), rule('olive garden', 'Dining Out')];
    expect(nameOf(categorize('olive garden to go', rules, CATEGORIES)?.categoryId)).toBe('Dining Out');
  });

  it('prefers rules set by hand over AI-learned ones of the same length', () => {
    const rules = [rule('sams', 'Dining Out', 'ai', 9), rule('mias', 'Gifts', 'manual', 0)];
    expect(nameOf(categorize("Sam's and Mia's thing", rules, CATEGORIES)?.categoryId)).toBe('Gifts');
  });

  it('then prefers the more-used rule', () => {
    const rules = [rule('sams', 'Dining Out', 'manual', 5), rule('mias', 'Gifts', 'manual', 1)];
    expect(nameOf(categorize("Sam's and Mia's thing", rules, CATEGORIES)?.categoryId)).toBe('Dining Out');
  });

  it('ignores rules for hidden or deleted categories', () => {
    const cats = CATEGORIES.map((c) => (c.name === 'Household' ? { ...c, archived: true } : c));
    expect(nameOf(categorize('Costco', [rule('costco', 'Household')], cats)?.categoryId)).toBe('Groceries');
    expect(nameOf(categorize('Costco', [rule('costco', 'Gone')], CATEGORIES)?.categoryId)).toBe('Groceries');
  });

  it('learns Olive Garden after one correction (the check from PLAN.md)', () => {
    // Nothing recognizes it at first, so someone picks Dining Out by hand…
    expect(categorize('Olive Garden', [], CATEGORIES)).toBeNull();
    // …and confirms the suggested phrase as a rule.
    const phrase = suggestRulePhrase('Olive Garden');
    expect(phrase).toBe('olive garden');
    const rules = [rule(phrase, 'Dining Out')];
    // Later entries categorize themselves.
    expect(categorize('Dinner at Olive Garden', rules, CATEGORIES)).toEqual({
      categoryId: 'id-Dining Out',
      source: 'rule',
      keyword: 'olive garden',
    });
    expect(nameOf(categorize('olive garden takeout', rules, CATEGORIES)?.categoryId)).toBe('Dining Out');
  });
});

describe('suggestRulePhrase', () => {
  it.each([
    ['Dinner at Olive Garden', 'olive garden'],
    ['Olive Garden', 'olive garden'],
    ['Costco gas', 'costco gas'],
    ['Uber to dinner', 'uber'],
    ["Mia's bday present", 'mias bday present'],
    ['Lunch with Sam', 'sam'],
    ["$45 Joe's Pizza Palace downtown", 'joes pizza palace'],
    ['Venmo 25', 'venmo'],
    ['Dinner', 'dinner'],
    ['', ''],
  ])('%j → %j', (note, expected) => {
    expect(suggestRulePhrase(note)).toBe(expected);
  });
});

describe('noteContains', () => {
  it('matches whole words and plurals', () => {
    expect(noteContains('Dinner at Olive Garden', 'olive garden')).toBe(true);
    expect(noteContains('two movies', 'movie')).toBe(true);
    expect(noteContains('gasket', 'gas')).toBe(false);
    expect(noteContains('anything', '')).toBe(false);
  });
});

describe('parseRuleKeyword', () => {
  it('normalizes what was typed', () => {
    expect(parseRuleKeyword('  Olive Garden! ')).toEqual({ keyword: 'olive garden' });
  });

  it.each(['', 'a', '123', '!!!', 'x'.repeat(41)])('rejects %j', (input) => {
    expect(parseRuleKeyword(input)).toHaveProperty('error');
  });
});
