import { categoryText } from '../lib/categories';
import { formatShortDate } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Category, Entry } from '../lib/types';
import { card, cls } from '../lib/ui';
import { LabelMarks } from './Labels';
import { MemberBadge } from './MemberBadge';

interface Props {
  overdue: Entry[];
  upcoming: Entry[];
  names: Map<string, string>;
  categories: ReadonlyMap<string, Category>;
  /** Entries the AI step is categorizing right now. */
  sorting?: ReadonlySet<string>;
  onMarkSpent: (entry: Entry) => void;
  onSelect: (entry: Entry) => void;
}

/**
 * Costs you expect to pay. Past-due ones come first and ask "did these happen?": tap ✓ to mark
 * one spent, or tap the row to move the date or delete it.
 */
export function PlannedList({ overdue, upcoming, names, categories, sorting, onMarkSpent, onSelect }: Props) {
  if (!overdue.length && !upcoming.length) return null;
  const total = (list: Entry[]) => list.reduce((sum, e) => sum + e.amount_cents, 0);

  return (
    <section className="flex flex-col gap-4" aria-label="Planned costs">
      {overdue.length > 0 && (
        <div>
          <h2 className="mb-1.5 flex justify-between px-1 text-xs font-semibold uppercase tracking-wide text-amber-700">
            <span>Did these happen?</span>
            <span className="tabular-nums">{formatMoney(total(overdue))}</span>
          </h2>
          <Rows entries={overdue} names={names} categories={categories} sorting={sorting} onMarkSpent={onMarkSpent} onSelect={onSelect} overdue />
        </div>
      )}
      {upcoming.length > 0 && (
        <div>
          <h2 className="mb-1.5 flex justify-between px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
            <span>Planned</span>
            <span className="tabular-nums">{formatMoney(total(upcoming))}</span>
          </h2>
          <Rows entries={upcoming} names={names} categories={categories} sorting={sorting} onMarkSpent={onMarkSpent} onSelect={onSelect} />
        </div>
      )}
    </section>
  );
}

function Rows({
  entries,
  names,
  categories,
  sorting,
  onMarkSpent,
  onSelect,
  overdue = false,
}: Omit<Props, 'overdue' | 'upcoming'> & { entries: Entry[]; overdue?: boolean }) {
  return (
    <ul className={cls(card, 'divide-y divide-stone-100 overflow-hidden', overdue && 'ring-amber-300')}>
      {entries.map((entry) => {
        const category = entry.category_id ? categories.get(entry.category_id) : undefined;
        // The "Did these happen?" heading already says these are past due; the date is enough.
        const when = formatShortDate(entry.date);
        return (
          <li key={entry.id} className="flex items-center">
            <button
              type="button"
              onClick={() => onSelect(entry)}
              className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-2 pl-4 text-left transition hover:bg-stone-50"
            >
              <MemberBadge name={names.get(entry.created_by)} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate">{entry.note}</span>
                  <LabelMarks labels={entry} />
                </span>
                <span className={cls('block truncate text-xs', overdue ? 'text-amber-700' : 'text-stone-500')}>
                  {category ? `${when} · ${categoryText(category)}` : sorting?.has(entry.id) ? `${when} · Sorting…` : when}
                </span>
              </span>
              <span className="font-medium tabular-nums">{formatMoney(entry.amount_cents)}</span>
            </button>
            <button
              type="button"
              onClick={() => onMarkSpent(entry)}
              aria-label={`Mark spent: ${entry.note}`}
              title="Mark spent"
              className="mr-3 grid size-9 shrink-0 place-items-center rounded-full border-2 border-emerald-600 text-emerald-700 transition hover:bg-emerald-50 active:bg-emerald-100"
            >
              <svg viewBox="0 0 20 20" className="size-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="m4.5 10.5 3.5 3.5 7.5-8" />
              </svg>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
