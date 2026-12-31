import { useState } from 'react';
import { categoryText } from '../lib/categories';
import type { Suggestion } from '../lib/categorize';
import { periodLabel } from '../lib/dates';
import type { Labels } from '../lib/labels';
import { centsToInput, parseMoney } from '../lib/money';
import type { BudgetPeriod, Category, CategorySource, Entry, EntryPatch } from '../lib/types';
import { dangerButton, inputClass, primaryButton, secondaryButton } from '../lib/ui';
import { CategoryPicker } from './CategoryPicker';
import { LabelCheckboxes } from './Labels';
import { MoneyInput } from './MoneyInput';
import { Sheet } from './Sheet';

interface Props {
  entry: Entry;
  /** The period on screen, for the "this moves it to another period" warnings. */
  period: BudgetPeriod;
  categories: Category[];
  suggest: (note: string) => Suggestion | null;
  /** Gets the changes plus the automatic suggestion for the saved note, so a manual change can be learned. */
  onSave: (patch: EntryPatch, suggestion: Suggestion | null) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

export function EntryEditor({ entry, period, categories, suggest, onSave, onDelete, onClose }: Props) {
  const planned = entry.status === 'planned';
  const [amount, setAmount] = useState(centsToInput(entry.amount_cents));
  const [refund, setRefund] = useState(entry.amount_cents < 0);
  const [labels, setLabels] = useState<Labels>({ is_gift: entry.is_gift, is_travel: entry.is_travel });
  const [note, setNote] = useState(entry.note);
  const [date, setDate] = useState(entry.date);
  const [categoryId, setCategoryId] = useState(entry.category_id);
  const [source, setSource] = useState<CategorySource | null>(entry.category_source);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  function save() {
    const cents = parseMoney(amount);
    if (!cents) {
      setError('Enter an amount: type 1250 for $12.50');
      return;
    }
    if (!note.trim()) {
      setError('Add a short note');
      return;
    }
    const patch: EntryPatch = { amount_cents: refund ? -cents : cents, note: note.trim(), date, ...labels };
    if (categoryId !== entry.category_id || source !== entry.category_source) {
      patch.category_id = categoryId;
      patch.category_source = source;
    }
    void run(() => onSave(patch, suggest(note.trim())));
  }

  // Editing the note re-runs the automatic category, unless someone picked one by hand.
  function changeNote(value: string) {
    setNote(value);
    if (source === 'manual') return;
    const suggestion = suggest(value);
    if (suggestion) {
      setCategoryId(suggestion.categoryId);
      setSource(suggestion.source);
    }
  }

  function chooseAutomatically() {
    const suggestion = suggest(note);
    setCategoryId(suggestion?.categoryId ?? null);
    setSource(suggestion?.source ?? null);
    setPicking(false);
  }

  const category = categories.find((c) => c.id === categoryId);
  const automatic = source !== null && source !== 'manual';

  // Two taps instead of window.confirm(), which blocks the page and behaves badly in installed apps.
  function remove() {
    if (confirmingDelete) void run(onDelete);
    else setConfirmingDelete(true);
  }

  return (
    <Sheet title={planned ? 'Edit planned cost' : 'Edit purchase'} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Amount</span>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
            <MoneyInput
              placeholder="0.00"
              value={amount}
              onChange={setAmount}
              className={`${inputClass} pl-7 tabular-nums`}
            />
          </div>
        </label>
        {!planned && (
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="size-4 accent-emerald-600" />
            This is a refund (adds money back)
          </label>
        )}
        <div className="flex items-center gap-x-5 text-sm text-stone-700">
          <LabelCheckboxes value={labels} onChange={setLabels} />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Note</span>
          <input maxLength={200} value={note} onChange={(e) => changeNote(e.target.value)} className={inputClass} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Category</span>
          <button
            type="button"
            onClick={() => setPicking(true)}
            className={`${inputClass} flex items-center justify-between gap-2 text-left`}
          >
            <span className={category ? 'truncate' : 'text-stone-400'}>{category ? categoryText(category) : 'No category'}</span>
            <span className="shrink-0 text-sm text-stone-400">{category && automatic ? 'auto ▾' : '▾'}</span>
          </button>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">{planned ? 'Expected date' : 'Date'}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || entry.date)} className={inputClass} />
        </label>
        {date > period.end_date && (
          <p className="text-sm text-amber-700">
            This is after {periodLabel(period.start_date, period.end_date)}, so it will count toward a later period.
          </p>
        )}
        {date < period.start_date && !planned && (
          <p className="text-sm text-amber-700">
            This is before {periodLabel(period.start_date, period.end_date)}, so it will count toward an earlier period.
          </p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={remove}
            onBlur={() => setConfirmingDelete(false)}
            disabled={busy}
            className={`${dangerButton} mr-auto px-2 ${confirmingDelete ? 'bg-red-50' : ''}`}
          >
            {confirmingDelete ? 'Tap again to delete' : 'Delete'}
          </button>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primaryButton}>
            Save
          </button>
        </div>
      </form>
      {picking && (
        <CategoryPicker
          categories={categories}
          selectedId={automatic ? undefined : categoryId}
          onSelect={(id) => {
            setCategoryId(id);
            setSource(id ? 'manual' : null);
            setPicking(false);
          }}
          onAuto={chooseAutomatically}
          onClose={() => setPicking(false)}
        />
      )}
    </Sheet>
  );
}
