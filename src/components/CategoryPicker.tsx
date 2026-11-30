import type { Category } from '../lib/types';
import { cls } from '../lib/ui';
import { Sheet } from './Sheet';

interface Props {
  categories: Category[];
  /** The current choice: a category id, null for "No category", or undefined for automatic. */
  selectedId: string | null | undefined;
  onSelect: (id: string | null) => void;
  /** When given, offers "Choose automatically" to go back to the suggestion. */
  onAuto?: () => void;
  onClose: () => void;
}

/** Pick a category for an entry. Hidden categories aren't offered, unless the entry already has one. */
export function CategoryPicker({ categories, selectedId, onSelect, onAuto, onClose }: Props) {
  const choices = categories.filter((c) => !c.archived || c.id === selectedId);
  const option = (selected: boolean) =>
    cls(
      'flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition',
      selected ? 'border-emerald-500 bg-emerald-50 font-medium text-emerald-900' : 'border-stone-200 hover:bg-stone-50',
    );

  return (
    <Sheet title="Category" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        {choices.map((c) => (
          <button key={c.id} type="button" onClick={() => onSelect(c.id)} className={option(selectedId === c.id)}>
            <span className="shrink-0">{c.icon ?? '•'}</span>
            <span className="truncate">{c.name}</span>
          </button>
        ))}
        <button type="button" onClick={() => onSelect(null)} className={option(selectedId === null)}>
          <span className="shrink-0 text-stone-400">–</span>
          <span className="truncate">No category</span>
        </button>
        {onAuto && (
          <button type="button" onClick={onAuto} className={option(selectedId === undefined)}>
            <span className="shrink-0">✨</span>
            <span className="truncate">Choose automatically</span>
          </button>
        )}
      </div>
      <p className="text-xs text-stone-500">To add or rename categories, tap 🏷️ at the top of the dashboard.</p>
    </Sheet>
  );
}
