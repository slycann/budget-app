import { useState } from 'react';
import { centsToInput, formatMoney, parseMoney } from '../lib/money';
import type { Totals } from '../lib/totals';
import { card, cls, inputClass, primaryButton } from '../lib/ui';

interface Props {
  totals: Totals;
  onSaveBudget: (cents: number) => Promise<void>;
}

export function SummaryCard({ totals, onSaveBudget }: Props) {
  const [editingBudget, setEditingBudget] = useState(false);
  const { budget, spent, remaining, daysLeft, dailyPace } = totals;
  const over = remaining < 0;
  const spentPct = budget > 0 ? Math.min(100, Math.max(0, (spent / budget) * 100)) : spent > 0 ? 100 : 0;

  return (
    <section className={`${card} p-5`}>
      <p className="text-sm font-medium text-stone-500">Remaining</p>
      <p className={cls('mt-1 text-4xl font-semibold tracking-tight tabular-nums', over ? 'text-red-600' : 'text-stone-900')}>
        {formatMoney(remaining)}
      </p>

      <div
        className="mt-4 h-3 overflow-hidden rounded-full bg-stone-100"
        role="progressbar"
        aria-label="Share of budget spent"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(spentPct)}
      >
        <div
          className={cls('h-full rounded-full transition-[width] duration-500', over ? 'bg-red-500' : 'bg-emerald-500')}
          style={{ width: `${spentPct}%` }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-sm">
        <span className="text-stone-600">
          Spent <span className="font-medium tabular-nums text-stone-900">{formatMoney(spent)}</span>
        </span>
        {!editingBudget && (
          <button
            type="button"
            onClick={() => setEditingBudget(true)}
            className="rounded-lg px-2 py-1 text-stone-600 hover:bg-stone-100"
            title="Change this month's budget"
          >
            of <span className="font-medium tabular-nums text-stone-900">{formatMoney(budget)}</span> ✎
          </button>
        )}
      </div>

      {editingBudget && (
        <BudgetEditor
          initial={budget}
          onCancel={() => setEditingBudget(false)}
          onSave={async (cents) => {
            await onSaveBudget(cents);
            setEditingBudget(false);
          }}
        />
      )}

      {over ? (
        <p className="mt-2 text-sm font-medium text-red-600">Over budget by {formatMoney(-remaining)}</p>
      ) : (
        dailyPace !== null &&
        dailyPace > 0 && (
          <p className="mt-2 text-sm text-stone-500">
            ≈ {formatMoney(dailyPace)}/day for {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
          </p>
        )
      )}
    </section>
  );
}

function BudgetEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: number;
  onSave: (cents: number) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(centsToInput(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const cents = parseMoney(value);
    if (cents === null) {
      setError('Enter an amount, like 2000');
      return;
    }
    setBusy(true);
    try {
      await onSave(cents);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <form
      className="mt-3 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="text-sm font-medium text-stone-700" htmlFor="budget-amount">
        Budget for this period
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
          <input
            id="budget-amount"
            autoFocus
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={`${inputClass} pl-7`}
          />
        </div>
        <button type="submit" disabled={busy} className={primaryButton}>
          Save
        </button>
        <button type="button" onClick={onCancel} className="px-2 text-sm text-stone-500 hover:text-stone-800">
          Cancel
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
