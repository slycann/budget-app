import { useRef, useState } from 'react';
import { categoryText } from '../lib/categories';
import type { Suggestion } from '../lib/categorize';
import { formatShortDate, periodLabel } from '../lib/dates';
import { NO_LABELS } from '../lib/labels';
import { formatCentsEntry, parseMoney } from '../lib/money';
import { defaultPlannedDate } from '../lib/planned';
import type { BudgetPeriod, Category, EntryStatus, NewEntry } from '../lib/types';
import { card, cls, inputClass, primaryButton } from '../lib/ui';
import { CategoryPicker } from './CategoryPicker';
import { LabelCheckboxes } from './Labels';
import { MoneyInput } from './MoneyInput';

interface Props {
  today: string;
  period: BudgetPeriod;
  categories: Category[];
  /** The automatic category for a note, if anything recognizes it. */
  suggest: (note: string) => Suggestion | null;
  /**
   * Gets the entry plus the suggestion that was on screen, so a manual change can be learned.
   * askAi is true when nothing recognized the note and nobody chose a category (not even
   * "No category"), so the AI step should try.
   */
  onAdd: (entry: NewEntry, suggestion: Suggestion | null, askAi: boolean) => Promise<void>;
  /** Next month's view: only planned costs, dated in that period. */
  plannedOnly?: boolean;
  /**
   * 'large' is the dashboard's first page: a big amount box, the note under it and a wide Add
   * button, easy to hit with a thumb. 'compact' puts amount, note and Add in one row.
   */
  size?: 'compact' | 'large';
}

/** Logging a purchase (or a cost you expect) in a few seconds: amount, a note, Add. */
export function QuickAdd({ today, period, categories, suggest, onAdd, plannedOnly = false, size = 'compact' }: Props) {
  const large = size === 'large';
  const [status, setStatus] = useState<EntryStatus>(plannedOnly ? 'planned' : 'spent');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(plannedOnly ? defaultPlannedDate(period, today) : today);
  const [refund, setRefund] = useState(false);
  const [labels, setLabels] = useState(NO_LABELS);
  // undefined = use the automatic suggestion; null = "No category"; otherwise a category id.
  const [pickedId, setPicked] = useState<string | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const planned = status === 'planned';

  const suggestion = suggest(note);
  // A picked category someone else deleted in the meantime falls back to automatic.
  const picked = pickedId && !categories.some((c) => c.id === pickedId) ? undefined : pickedId;
  const categoryId = picked !== undefined ? picked : (suggestion?.categoryId ?? null);
  const category = categories.find((c) => c.id === categoryId);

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
      setError('Enter an amount: type 1250 for $12.50');
      return;
    }
    if (!note.trim()) {
      setError(planned ? 'Add a short note, like "Dinner with Sam"' : 'Add a short note, like "Trader Joe\'s"');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd(
        {
          status,
          amount_cents: refund ? -cents : cents,
          note: note.trim(),
          date,
          category_id: categoryId,
          category_source: picked !== undefined ? (picked ? 'manual' : null) : (suggestion?.source ?? null),
          ...labels,
        },
        suggestion,
        picked === undefined && !suggestion,
      );
      setAmount('');
      setNote('');
      setDate(planned ? defaultPlannedDate(period, today) : today);
      setRefund(false);
      setLabels(NO_LABELS);
      setPicked(undefined);
      // Compact (a computer, usually): ready for the next one. Large (a phone): put the keyboard
      // away so the confirmation shows.
      if (large) (document.activeElement as HTMLElement | null)?.blur?.();
      else amountRef.current?.focus();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  let chipText: string;
  let chipHint = '';
  if (category) {
    chipText = categoryText(category);
    if (picked === undefined) chipHint = 'auto';
  } else if (picked === null) {
    chipText = 'No category';
  } else {
    chipText = 'Category';
  }

  return (
    <form
      className={cls(card, 'flex flex-col', large ? 'gap-4 p-5 short:gap-3 short:p-4' : 'gap-3 p-4')}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {plannedOnly ? (
        <p className="text-sm text-stone-600">Add a cost you expect in {periodLabel(period.start_date, period.end_date)}.</p>
      ) : (
        <div
          role="radiogroup"
          aria-label="Kind of entry"
          className={cls('grid grid-cols-2 rounded-xl bg-stone-100 p-1 font-medium', large ? 'text-base' : 'text-sm')}
        >
          {(['spent', 'planned'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={status === kind}
              onClick={() => switchTo(kind)}
              className={cls(
                'rounded-lg transition',
                large ? 'py-2.5 short:py-1.5' : 'py-1.5',
                status === kind ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800',
              )}
            >
              {kind === 'spent' ? 'Spent' : 'Planned'}
            </button>
          ))}
        </div>
      )}

      {large ? (
        <>
          {/* The whole box is the amount field, so a tap anywhere on it brings up the number pad. */}
          <label
            className={cls(
              'flex h-28 cursor-text items-center justify-center rounded-2xl border border-stone-300 bg-white px-3 transition short:h-20',
              'focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20',
            )}
          >
            <span aria-hidden className={cls('text-4xl font-semibold short:text-3xl', amount ? 'text-stone-900' : 'text-stone-300')}>
              $
            </span>
            <MoneyInput
              ref={amountRef}
              aria-label="Amount"
              placeholder="0.00"
              value={amount}
              onChange={setAmount}
              // As wide as what's typed, so "$" and the amount stay centered together.
              style={{ width: `${Math.max(4, formatCentsEntry(amount).length) + 0.5}ch` }}
              className="min-w-0 max-w-full bg-transparent text-5xl font-semibold tabular-nums outline-none placeholder:text-stone-300 short:text-4xl"
            />
          </label>
          <input
            aria-label="Note"
            placeholder={planned ? 'What is it for?' : 'What was it?'}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${inputClass} h-14 text-lg short:h-12`}
          />
        </>
      ) : (
        <div className="flex gap-2">
          <div className="relative w-24 shrink-0 min-[360px]:w-28">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400">$</span>
            <MoneyInput
              ref={amountRef}
              aria-label="Amount"
              placeholder="0.00"
              value={amount}
              onChange={setAmount}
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
            className={`${primaryButton} shrink-0 px-3 min-[360px]:px-3.5`}
            aria-label={planned ? 'Add planned cost' : 'Add purchase'}
          >
            {busy ? '…' : 'Add'}
          </button>
        </div>
      )}

      <div className={cls('flex flex-wrap items-center gap-x-3 gap-y-2 text-stone-600', large ? 'text-base' : 'text-sm')}>
        <button
          type="button"
          onClick={() => setPicking(true)}
          aria-label={`Category: ${chipText}${chipHint ? ' (chosen automatically)' : ''}. Change`}
          className={cls(
            'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 transition',
            picked !== undefined && category
              ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
              : category
                ? 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
                : 'border-dashed border-stone-300 text-stone-500 hover:bg-stone-50',
          )}
        >
          <span className="truncate">{chipText}</span>
          {chipHint && <span className="text-xs text-stone-400">{chipHint}</span>}
          <span aria-hidden className="text-stone-400">
            ▾
          </span>
        </button>
        <label className="flex items-center gap-2">
          <span>{planned ? 'Expected' : 'Date'}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || today)}
            // 16px text: smaller makes iPhone Safari zoom in when the field is tapped.
            className="rounded-lg border border-stone-200 px-2 py-1 text-base"
          />
        </label>
        {/* Labels on the left; Refund, which changes the budget math, apart from them. */}
        <div className={cls('flex items-center gap-x-4', large ? 'w-full' : 'ml-auto')}>
          <LabelCheckboxes value={labels} onChange={setLabels} large={large} />
          {!planned && (
            <label className="ml-auto flex items-center gap-2">
              <input
                type="checkbox"
                checked={refund}
                onChange={(e) => setRefund(e.target.checked)}
                className={cls('accent-emerald-600', large ? 'size-5' : 'size-4')}
              />
              Refund
            </label>
          )}
        </div>
      </div>

      {date > period.end_date && (
        <p className="text-sm text-amber-700">
          This is after {formatShortDate(period.end_date)}, so it will count toward a later period, not this one.
        </p>
      )}
      {date < period.start_date && (!planned || plannedOnly) && (
        <p className="text-sm text-amber-700">
          This is before {formatShortDate(period.start_date)}, so it will count toward an earlier period, not this one.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {large && (
        <button type="submit" disabled={busy} className={`${primaryButton} h-16 w-full rounded-2xl text-xl short:h-14`}>
          {busy ? 'Adding…' : planned ? 'Add planned cost' : refund ? 'Add refund' : 'Add purchase'}
        </button>
      )}

      {picking && (
        <CategoryPicker
          categories={categories}
          selectedId={picked}
          onSelect={(id) => {
            setPicked(id);
            setPicking(false);
          }}
          onAuto={() => {
            setPicked(undefined);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </form>
  );
}
