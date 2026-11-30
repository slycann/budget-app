import { useState } from 'react';
import { centsToInput, parseMoney } from '../lib/money';
import type { BudgetPeriod, Entry, EntryPatch } from '../lib/types';
import { dangerButton, inputClass, primaryButton, secondaryButton } from '../lib/ui';
import { Sheet } from './Sheet';

interface Props {
  entry: Entry;
  period: BudgetPeriod;
  onSave: (patch: EntryPatch) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

export function EntryEditor({ entry, period, onSave, onDelete, onClose }: Props) {
  const planned = entry.status === 'planned';
  const [amount, setAmount] = useState(centsToInput(entry.amount_cents));
  const [refund, setRefund] = useState(entry.amount_cents < 0);
  const [note, setNote] = useState(entry.note);
  const [date, setDate] = useState(entry.date);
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
      setError('Enter an amount, like 12.50');
      return;
    }
    if (!note.trim()) {
      setError('Add a short note');
      return;
    }
    void run(() => onSave({ amount_cents: refund ? -cents : cents, note: note.trim(), date }));
  }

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
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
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
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Note</span>
          <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">{planned ? 'Expected date' : 'Date'}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || entry.date)} className={inputClass} />
        </label>
        {date > period.end_date && (
          <p className="text-sm text-amber-700">This is after the current period, so it will count toward a later month.</p>
        )}
        {date < period.start_date && !planned && (
          <p className="text-sm text-amber-700">This date is before the current budget period, so it won't count here.</p>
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
    </Sheet>
  );
}
