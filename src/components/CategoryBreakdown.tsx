import { useState } from 'react';
import { FALLBACK_COLOR, UNCATEGORIZED, type CategoryTotal } from '../lib/categories';
import { formatMoney } from '../lib/money';
import type { Category } from '../lib/types';
import { card, cls } from '../lib/ui';

const COLLAPSED_ROWS = 5;

interface Props {
  rows: CategoryTotal[];
  categories: ReadonlyMap<string, Category>;
  /** The category whose purchases are shown below, if any. */
  selected: string | null;
  onSelect: (key: string | null) => void;
}

/**
 * Where the money went this period, per category: spent (solid) plus planned (striped).
 * Tap a row to show only that category's purchases; tap it again to show everything.
 */
export function CategoryBreakdown({ rows, categories, selected, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  if (rows.length === 0) return null;

  const visible = expanded ? rows : rows.slice(0, COLLAPSED_ROWS);
  const max = Math.max(...rows.map((r) => Math.max(0, r.spent) + Math.max(0, r.planned)), 1);

  return (
    <section aria-label="Spending by category">
      <h2 className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">By category</h2>
      <ul className={`${card} divide-y divide-stone-100 overflow-hidden`}>
        {visible.map((row) => {
          const category = row.key === UNCATEGORIZED ? undefined : categories.get(row.key);
          const color = category?.color ?? FALLBACK_COLOR;
          const isSelected = row.key === selected;
          const spentPct = (Math.max(0, row.spent) / max) * 100;
          const plannedPct = (Math.max(0, row.planned) / max) * 100;
          return (
            <li key={row.key}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(isSelected ? null : row.key)}
                className={cls(
                  'flex w-full flex-col gap-1.5 px-4 py-2.5 text-left transition',
                  isSelected ? 'bg-emerald-50' : 'hover:bg-stone-50',
                )}
              >
                <span className="flex w-full items-baseline gap-2">
                  <span className="shrink-0">{category?.icon ?? (category ? '•' : '–')}</span>
                  <span className={cls('min-w-0 flex-1 truncate', !category && 'text-stone-500')}>
                    {category?.name ?? 'No category'}
                  </span>
                  {row.planned !== 0 && (
                    <span className="shrink-0 text-xs text-stone-500 tabular-nums">
                      +{formatMoney(row.planned)}
                      {/* On the narrowest phones the striped bar says "planned" and the name needs the room. */}
                      <span className="hidden min-[360px]:inline"> planned</span>
                    </span>
                  )}
                  <span className="shrink-0 font-medium tabular-nums">{formatMoney(row.spent)}</span>
                </span>
                <span className="flex h-1.5 w-full overflow-hidden rounded-full bg-stone-100" aria-hidden>
                  <span style={{ width: `${spentPct}%`, backgroundColor: color }} />
                  <span
                    style={{
                      width: `${plannedPct}%`,
                      backgroundImage: `repeating-linear-gradient(135deg, ${color} 0 3px, ${color}55 3px 6px)`,
                    }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {rows.length > COLLAPSED_ROWS && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1.5 w-full rounded-lg py-1 text-center text-sm text-stone-500 hover:bg-stone-100 hover:text-stone-800"
        >
          {expanded ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}
