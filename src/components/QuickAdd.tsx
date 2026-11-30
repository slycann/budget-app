import { useRef, useState } from 'react';
import { formatShortDate } from '../lib/dates';
import { parseMoney } from '../lib/money';
import { defaultPlannedDate } from '../lib/planned';
import type { BudgetPeriod, EntryStatus, NewEntry } from '../lib/types';
import { card, cls, inputClass, primaryButton } from '../lib/ui';

interface Props {
  today: string;
  period: BudgetPeriod;
  onAdd: (entry: NewEntry) => Promise<void>;
}

/** Amount + note in one row, so logging a purchase (or a cost you expect) takes a few seconds. */
export function QuickAdd({ today, period, onAdd }: Props) {
  const [status, setStatus] = useState<EntryStatus>('spent');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [refund, setRefund] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const planned = status === 'planned';

  function switchTo(next: EntryStatus) {
    setStatus(next);
    // Swap the default date, unless someone already picked one.
    if (next === 'planned' && date === today) setDate(defaultPlannedDate(period, today));
    if (next === 'spent' && date === defaultPlannedDate(period, today)) setDate(today);
    if (next === 'planned') setRefund(false);
  }

  async function submit() {
    const cents = parseMoney(amount);
    if (!cents) {
      setError('Enter an amount, like 12.50');
      return;
    }
    if (!note.trim()) {
      setError(planned ? 'Add a short note, like "Dinner with Sam"' : 'Add a short note, like "Trader Joe\'s"');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd({ status, amount_cents: refund ? -cents : cents, note: note.trim(), date });
      setAmount('');
      setNote('');
      setDate(planned ? defaultPlannedDate(period, today) : today);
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
      <div role="radiogroup" aria-label="Kind of entry" className="grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-sm font-medium">
        {(['spent', 'planned'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={status === kind}
            onClick={() => switchTo(kind)}
            className={cls(
              'rounded-lg py-1.5 transition',
              status === kind ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800',
            )}
          >
            {kind === 'spent' ? 'Spent' : 'Planned'}
          </button>
        ))}
      </div>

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
          placeholder={planned ? 'What is it for?' : 'What was it?'}
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={busy}
          className={`${primaryButton} shrink-0 px-3.5`}
          aria-label={planned ? 'Add planned cost' : 'Add purchase'}
        >
          {busy ? '…' : 'Add'}
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 text-sm text-stone-600">
        <label className="flex items-center gap-2">
          <span>{planned ? 'Expected' : 'Date'}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || today)}
            className="rounded-lg border border-stone-200 px-2 py-1 text-sm"
          />
        </label>
        {!planned && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={refund}
              onChange={(e) => setRefund(e.target.checked)}
              className="size-4 accent-emerald-600"
            />
            Refund
          </label>
        )}
      </div>

      {date > period.end_date && (
        <p className="text-sm text-amber-700">
          This is after {formatShortDate(period.end_date)}, so it will count toward a later month, not this one.
        </p>
      )}
      {date < period.start_date && !planned && (
        <p className="text-sm text-amber-700">This date is before the current budget period, so it won't count here.</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
