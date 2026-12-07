import { useState } from 'react';
import { formatShortDate } from '../lib/dates';
import { centsToInput, formatMoney, parseMoney } from '../lib/money';
import type { Entry } from '../lib/types';
import { inputClass, primaryButton, secondaryButton } from '../lib/ui';
import { MoneyInput } from './MoneyInput';
import { Sheet } from './Sheet';

interface Props {
  entry: Entry;
  today: string;
  onConfirm: (actualCents: number, date: string) => Promise<void>;
  onClose: () => void;
}

/** Turns a planned cost into a purchase. The amount starts at the estimate; change it if it differed. */
export function MarkSpentSheet({ entry, today, onConfirm, onClose }: Props) {
  const [amount, setAmount] = useState(centsToInput(entry.amount_cents));
  const [date, setDate] = useState(entry.date <= today ? entry.date : today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    const cents = parseMoney(amount);
    if (!cents) {
      setError('Enter what it actually cost: type 9500 for $95.00');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(cents, date);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <Sheet title={`Mark "${entry.note}" as spent`} onClose={onClose}>
      <p className="text-sm text-stone-500">
        Planned {formatMoney(entry.amount_cents)} for {formatShortDate(entry.date)}.
      </p>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">What it actually cost</span>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
            <MoneyInput
              autoFocus
              placeholder="0.00"
              value={amount}
              onChange={setAmount}
              className={`${inputClass} pl-7 tabular-nums`}
            />
          </div>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-stone-700">Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value || today)} className={inputClass} />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? 'Saving…' : 'Mark spent'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
