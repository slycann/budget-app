import { describe, expect, it } from 'vitest';
import * as app from '../../../src/lib/categorize';
import { learnedKeyword, normalizeNote, noteContains, systemPrompt, userMessage } from './logic';

describe('matches the app exactly', () => {
  const notes = [
    "Trader Joe’s – $12.50!",
    'Café au lait',
    'AT&T bill',
    'Disney+ yearly',
    "Mia's bday present",
    '  lots   of   spaces  ',
    'H&M jeans',
    '7-Eleven snacks',
    'ÜBER-cool résumé paper',
    '',
  ];

  it.each(notes)('normalizes %j the same way', (note) => {
    expect(normalizeNote(note)).toBe(app.normalizeNote(note));
  });

  it.each([
    ['Dinner at Olive Garden', 'olive garden'],
    ['Movies with Sam', 'movie'],
    ['yarn for Mia', 'yarn'],
    ['yarn for Mia', 'mia yarn'],
    ['Tacos', 'taco'],
    ['bus pass', 'pass bus'],
    ['anything', ''],
  ])('agrees on whether %j contains %j', (note, phrase) => {
    expect(noteContains(note, phrase)).toBe(app.noteContains(note, phrase));
  });
});

describe('learnedKeyword', () => {
  it('keeps a phrase that appears in the note, normalized', () => {
    expect(learnedKeyword('Yarn from Michaels for Mia', 'Michaels', 'Shopping')).toBe('michaels');
    expect(learnedKeyword('Ollie’s Bargain Outlet', "Ollie's Bargain Outlet", 'Shopping')).toBe('ollies bargain outlet');
  });

  it('refuses phrases that are not in the note', () => {
    expect(learnedKeyword('bday present for Mia', 'birthday gift', 'Gifts')).toBeNull();
  });

  it('refuses empty, tiny, long, numeric and filler-only phrases', () => {
    expect(learnedKeyword('yarn for Mia', '', 'Shopping')).toBeNull();
    expect(learnedKeyword('x y z', 'x', 'Shopping')).toBeNull();
    expect(learnedKeyword('a very long store name with many words in it', 'a very long store name', 'Shopping')).toBeNull();
    expect(learnedKeyword('order 1234', '1234', 'Shopping')).toBeNull();
    expect(learnedKeyword('yarn for Mia', 'for', 'Shopping')).toBeNull();
  });

  it('learns nothing for Other', () => {
    expect(learnedKeyword('mystery thing', 'mystery thing', 'Other')).toBeNull();
    expect(learnedKeyword('mystery thing', 'mystery thing', ' other ')).toBeNull();
  });
});

describe('prompt', () => {
  it("lists the household's categories and mentions Other only when it exists", () => {
    expect(systemPrompt(['Groceries', 'Gifts', 'Other'])).toContain('Groceries, Gifts, Other');
    expect(systemPrompt(['Groceries', 'Other'])).toContain('pick Other');
    expect(systemPrompt(['Groceries', 'Gifts'])).toContain('closest one');
  });

  it('wraps the note so it reads as data', () => {
    expect(userMessage('yarn for Mia')).toBe('<note>yarn for Mia</note>');
  });
});
