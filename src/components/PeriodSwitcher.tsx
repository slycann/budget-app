import { formatShortDate, periodLabel } from '../lib/dates';
import type { PeriodNav } from '../lib/periods';
import type { BudgetPeriod } from '../lib/types';
import { cls } from '../lib/ui';

interface Props extends PeriodNav {
  current: BudgetPeriod;
  /** null = back to the current period. */
  onNavigate: (period: BudgetPeriod | null) => void;
}

const label = (p: BudgetPeriod) => periodLabel(p.start_date, p.end_date);

/** "‹ December 2026 ›": step through past periods and one ahead. */
export function PeriodSwitcher({ viewed, kind, prev, next, current, onNavigate }: Props) {
  const note =
    kind === 'past'
      ? 'Past period'
      : kind === 'future'
        ? `Starts ${formatShortDate(viewed.start_date)}`
        : `Through ${formatShortDate(viewed.end_date)}`;

  return (
    <nav aria-label="Budget periods" className="flex items-center gap-2">
      <Arrow direction="prev" target={prev} onNavigate={onNavigate} />
      <div className="min-w-0 flex-1 text-center">
        {/* Date ranges ("Dec 15 – Jan 14, 2027") are longer than month names: a size down keeps them whole at 320px. */}
        <h1 className={cls('truncate font-semibold', label(viewed).length > 16 ? 'text-lg' : 'text-xl')} aria-live="polite">
          {label(viewed)}
        </h1>
        <p className="text-xs text-stone-500">
          {note}
          {kind !== 'current' && (
            <>
              {' · '}
              <button
                type="button"
                onClick={() => onNavigate(null)}
                className="font-medium text-emerald-700 underline-offset-2 hover:underline"
              >
                Back to {label(current)}
              </button>
            </>
          )}
        </p>
      </div>
      <Arrow direction="next" target={next} onNavigate={onNavigate} />
    </nav>
  );
}

function Arrow({
  direction,
  target,
  onNavigate,
}: {
  direction: 'prev' | 'next';
  target: BudgetPeriod | null;
  onNavigate: (period: BudgetPeriod) => void;
}) {
  const name = direction === 'prev' ? 'Previous period' : 'Next period';
  return (
    <button
      type="button"
      disabled={!target}
      onClick={() => target && onNavigate(target)}
      aria-label={target ? `${name}: ${label(target)}` : `${name}: none`}
      title={target ? label(target) : undefined}
      className={cls(
        'grid size-10 shrink-0 place-items-center rounded-full text-stone-600 transition',
        target ? 'hover:bg-stone-200/60 active:bg-stone-200' : 'opacity-25',
      )}
    >
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={direction === 'prev' ? 'M12.5 4.5 7 10l5.5 5.5' : 'M7.5 4.5 13 10l-5.5 5.5'} />
      </svg>
    </button>
  );
}
