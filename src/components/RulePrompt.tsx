import { useState } from 'react';
import { categoryText } from '../lib/categories';
import { noteContains, parseRuleKeyword, suggestRulePhrase } from '../lib/categorize';
import type { Category } from '../lib/types';
import { card, inputClass, primaryButton } from '../lib/ui';

interface Props {
  note: string;
  category: Category;
  onSave: (keyword: string) => Promise<void>;
  onDismiss: () => void;
}

/**
 * Shown after someone picks a category by hand: offers to remember it for similar notes.
 * The phrase is pre-filled from the note and editable, so the app never learns a rule nobody saw.
 */
export function RulePrompt({ note, category, onSave, onDismiss }: Props) {
  const [phrase, setPhrase] = useState(() => suggestRulePhrase(note));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const parsed = parseRuleKeyword(phrase);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(parsed.keyword);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  const misses = phrase.trim() !== '' && !noteContains(note, phrase);

  return (
    <form
      aria-label="Remember this category"
      className={`${card} flex flex-col gap-2 p-4 ring-emerald-300`}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-stone-700">
          Always use <span className="font-medium">{categoryText(category)}</span> for notes with:
        </p>
        <button type="button" onClick={onDismiss} className="-mr-1 -mt-1 rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100">
          Not now
        </button>
      </div>
      <div className="flex gap-2">
        <input
          aria-label="Phrase to look for in notes"
          value={phrase}
          maxLength={60}
          onChange={(e) => setPhrase(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={busy} className={`${primaryButton} shrink-0`}>
          {busy ? '…' : 'Save'}
        </button>
      </div>
      {misses && <p className="text-xs text-amber-700">“{note}” doesn't contain that phrase, so the rule wouldn't match it.</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
