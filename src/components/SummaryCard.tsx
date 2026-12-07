import { useState } from 'react';
import { centsToInput, formatMoney, parseMoney } from '../lib/money';
import type { PeriodKind } from '../lib/periods';
import { barSegments, type Totals } from '../lib/totals';
import { card, cls, inputClass, primaryButton } from '../lib/ui';
import { MoneyInput } from './MoneyInput';

interface Props {
  totals: Totals;
  /** A past period shows what was left over; the others show what's left to spend. */
  kind?: PeriodKind;
  /** A line under the numbers, e.g. that next month's budget is a copy of this month's. */
  budgetNote?: string;
  onSaveBudget: (cents: number) => Promise<void>;
}

// Planned costs are drawn as amber stripes, so they read as "spoken for, not spent yet".
const plannedStripes = 'bg-[repeating-linear-gradient(135deg,#fbbf24_0_5px,#fde68a_5px_10px)]';

/**
 * The headline numbers. With no planned costs it shows what's remaining. Once something is
 * planned, the headline becomes what's available after those plans, with remaining beneath it.
 */
export function SummaryCard({ totals, kind = 'current', budgetNote, onSaveBudget }: Props) {
  const [editingBudget, setEditingBudget] = useState(false);
  const { budget, spent, held, remaining, available, daysLeft, dailyPace } = totals;
  const hasPlanned = held !== 0;
  const headline = hasPlanned ? available : remaining;
  const { spentPct, plannedPct } = barSegments(totals);
  const past = kind === 'past';
  const headlineLabel = past
    ? hasPlanned
      ? 'Left over, counting planned costs'
      : 'Left over'
    : hasPlanned
      ? 'Available after planned costs'
      : 'Remaining';

  return (
    <section className={`${card} p-5`}>
      <p className="text-sm font-medium text-stone-500">{headlineLabel}</p>
      <p className={cls('mt-1 text-4xl font-semibold tracking-tight tabular-nums', headline < 0 ? 'text-red-600' : 'text-stone-900')}>
        {formatMoney(headline)}
      </p>
      {hasPlanned && (
        <p className="mt-1 text-sm text-stone-500">
          <span className={cls('font-medium tabular-nums', remaining < 0 ? 'text-red-600' : 'text-stone-700')}>{formatMoney(remaining)}</span>{' '}
          {past ? 'left over' : 'remaining'} if you count only what's spent
        </p>
      )}

      <div
        className="mt-4 flex h-3 overflow-hidden rounded-full bg-stone-100"
        role="img"
        aria-label={`${Math.round(spentPct)}% of the budget spent${hasPlanned ? `, ${Math.round(plannedPct)}% planned` : ''}`}
      >
        <div
          className={cls('h-full transition-[width] duration-500', remaining < 0 ? 'bg-red-500' : 'bg-emerald-500')}
          style={{ width: `${spentPct}%` }}
        />
        <div className={`h-full transition-[width] duration-500 ${plannedStripes}`} style={{ width: `${plannedPct}%` }} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-sm">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-600">
          <span className="flex items-center gap-1.5">
            <span className={cls('size-2.5 rounded-full', remaining < 0 ? 'bg-red-500' : 'bg-emerald-500')} />
            Spent <span className="font-medium tabular-nums text-stone-900">{formatMoney(spent)}</span>
          </span>
          {hasPlanned && (
            <span className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${plannedStripes}`} />
              Planned <span className="font-medium tabular-nums text-stone-900">{formatMoney(held)}</span>
            </span>
          )}
        </span>
        {!editingBudget && (
          <button
            type="button"
            onClick={() => setEditingBudget(true)}
            className="shrink-0 rounded-lg px-2 py-1 text-stone-600 hover:bg-stone-100"
            title="Change this period's budget"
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

      {remaining < 0 ? (
        <p className="mt-2 text-sm font-medium text-red-600">Over budget by {formatMoney(-remaining)}</p>
      ) : available < 0 ? (
        <p className="mt-2 text-sm font-medium text-amber-700">Planned costs would put you {formatMoney(-available)} over budget</p>
      ) : (
        dailyPace !== null &&
        dailyPace > 0 && (
          <p className="mt-2 text-sm text-stone-500">
            ≈ {formatMoney(dailyPace)}/day for {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
            {hasPlanned && ' after planned costs'}
          </p>
        )
      )}
      {budgetNote && !editingBudget && <p className="mt-2 text-xs text-stone-500">{budgetNote}</p>}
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
      setError('Enter the budget: type 200000 for $2,000.00');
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
          <MoneyInput
            id="budget-amount"
            autoFocus
            placeholder="0.00"
            value={value}
            onChange={setValue}
            className={`${inputClass} pl-7 tabular-nums`}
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
