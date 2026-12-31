import { categoryText } from '../lib/categories';
import { formatDayHeading } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Category, Entry } from '../lib/types';
import { card, cls } from '../lib/ui';
import { LabelMarks } from './Labels';
import { MemberBadge } from './MemberBadge';

interface Props {
  entries: Entry[];
  names: Map<string, string>;
  categories: ReadonlyMap<string, Category>;
  today: string;
  onSelect: (entry: Entry) => void;
  /** Shown when there are no purchases. */
  emptyText?: string;
  /** Entries the AI step is categorizing right now. */
  sorting?: ReadonlySet<string>;
}

/** Purchases grouped by day, newest first. Tap one to edit it. */
export function EntryList({ entries, names, categories, today, onSelect, emptyText, sorting }: Props) {
  if (entries.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
        {emptyText ?? 'No purchases yet this period. Add the first one above.'}
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-4" aria-label="Purchases">
      {groupByDate(entries).map(([date, items]) => (
        <div key={date}>
          <h2 className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
            {formatDayHeading(date, today)}
          </h2>
          <ul className={`${card} divide-y divide-stone-100 overflow-hidden`}>
            {items.map((entry) => {
              const category = entry.category_id ? categories.get(entry.category_id) : undefined;
              const plannedDiffers = entry.planned_amount_cents !== null && entry.planned_amount_cents !== entry.amount_cents;
              const details = [
                category ? categoryText(category) : sorting?.has(entry.id) && 'Sorting…',
                plannedDiffers && `Planned ${formatMoney(entry.planned_amount_cents ?? 0)}`,
              ].filter(Boolean);
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(entry)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-50"
                  >
                    <MemberBadge name={names.get(entry.created_by)} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate">{entry.note}</span>
                        <LabelMarks labels={entry} />
                      </span>
                      {details.length > 0 && <span className="block truncate text-xs text-stone-500">{details.join(' · ')}</span>}
                    </span>
                    <span className={cls('font-medium tabular-nums', entry.amount_cents < 0 && 'text-emerald-700')}>
                      {entry.amount_cents < 0 ? `+${formatMoney(-entry.amount_cents)}` : formatMoney(entry.amount_cents)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Entries are already sorted newest first, so consecutive runs share a date. */
function groupByDate(entries: Entry[]): [string, Entry[]][] {
  const groups: [string, Entry[]][] = [];
  for (const entry of entries) {
    const last = groups.at(-1);
    if (last && last[0] === entry.date) last[1].push(entry);
    else groups.push([entry.date, [entry]]);
  }
  return groups;
}
