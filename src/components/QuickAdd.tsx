import { useRef, useState } from 'react';
import { parseMoney } from '../lib/money';
import { inPeriod } from '../lib/totals';
import type { BudgetPeriod, NewEntry } from '../lib/types';
import { card, inputClass, primaryButton } from '../lib/ui';

interface Props {
  today: string;
  period: BudgetPeriod;
  onAdd: (entry: NewEntry) => Promise<void>;
}

/** Amount + note in one row, so logging a purchase takes a few seconds. */
export function QuickAdd({ today, period, onAdd }: Props) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [refund, setRefund] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  async function submit() {
    const cents = parseMoney(amount);
    if (!cents) {
      setError('Enter an amount, like 12.50');
      return;
    }
    if (!note.trim()) {
      setError('Add a short note, like "Trader Joe\'s"');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd({ status: 'spent', amount_cents: refund ? -cents : cents, note: note.trim(), date });
      setAmount('');
      setNote('');
      setDate(today);
      setRefund(false);
      amountRef.current?.focus();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className={`${card} flex flex-col gap-3 p-4`}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex gap-2">
        <div className="relative w-28 shrink-0">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
          <input
            ref={amountRef}
            aria-label="Amount"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputClass} pl-7 tabular-nums`}
          />
        </div>
        <input
          aria-label="Note"
          placeholder="What was it?"
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={busy} className={`${primaryButton} shrink-0 px-3.5`} aria-label="Add purchase">
          {busy ? '…' : 'Add'}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-stone-600">
        <input
          type="date"
          aria-label="Date"
          value={date}
          onChange={(e) => setDate(e.target.value || today)}
          className="rounded-lg border border-stone-200 px-2 py-1 text-sm"
        />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="size-4 accent-emerald-600" />
          Refund
        </label>
      </div>

      {!inPeriod(date, period) && (
        <p className="text-sm text-amber-700">This date is outside the current budget period, so it won't count here.</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
