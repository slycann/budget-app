import { useState } from 'react';
import type { CategoryActions } from '../hooks/useCategories';
import { categoryNameError, categoryText } from '../lib/categories';
import { parseRuleKeyword } from '../lib/categorize';
import type { Category, CategoryRule } from '../lib/types';
import { cls, dangerButton, inputClass, primaryButton, secondaryButton } from '../lib/ui';
import { Sheet } from './Sheet';

interface Props {
  categories: Category[];
  rules: CategoryRule[];
  actions: CategoryActions;
  onClose: () => void;
}

type Tab = 'categories' | 'rules';

/** Manage the household's categories and the rules that pick them automatically. */
export function CategoriesSheet({ categories, rules, actions, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('categories');

  return (
    <Sheet title="Categories" onClose={onClose}>
      <div role="tablist" aria-label="Show" className="grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-sm font-medium">
        {(['categories', 'rules'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cls(
              'rounded-lg py-1.5 transition',
              tab === t ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800',
            )}
          >
            {t === 'categories' ? 'Categories' : `Rules (${rules.length})`}
          </button>
        ))}
      </div>
      {tab === 'categories' ? (
        <CategoriesTab categories={categories} actions={actions} />
      ) : (
        <RulesTab categories={categories} rules={rules} actions={actions} />
      )}
    </Sheet>
  );
}

// ─── Categories ──────────────────────────────────────────────────────────────

function CategoriesTab({ categories, actions }: Pick<Props, 'categories' | 'actions'>) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const active = categories.filter((c) => !c.archived);
  const hidden = categories.filter((c) => c.archived);

  const row = (c: Category) =>
    editingId === c.id ? (
      <li key={c.id} className="py-3">
        <CategoryForm
          categories={categories}
          category={c}
          actions={actions}
          onDone={() => setEditingId(null)}
        />
      </li>
    ) : (
      <li key={c.id} className="flex items-center gap-3 py-2">
        <span className={cls('min-w-0 flex-1 truncate', c.archived && 'text-stone-500')}>{categoryText(c)}</span>
        <button
          type="button"
          onClick={() => setEditingId(c.id)}
          className="rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
        >
          Edit
        </button>
      </li>
    );

  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-stone-100">{active.map(row)}</ul>
      {hidden.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Hidden</h3>
          <ul className="divide-y divide-stone-100">{hidden.map(row)}</ul>
        </div>
      )}
      <div className="rounded-xl bg-stone-50 p-3">
        <h3 className="mb-2 text-sm font-medium text-stone-700">Add a category</h3>
        <CategoryForm categories={categories} actions={actions} />
      </div>
      <p className="text-xs text-stone-500">
        Hidden categories aren't offered or chosen automatically; past entries keep them. Deleting a category leaves its
        entries without one and removes its rules.
      </p>
    </div>
  );
}

/** Edits a category, or adds one when no category is given. */
function CategoryForm({
  categories,
  category,
  actions,
  onDone,
}: {
  categories: Category[];
  category?: Category;
  actions: CategoryActions;
  onDone?: () => void;
}) {
  const [icon, setIcon] = useState(category?.icon ?? '');
  const [name, setName] = useState(category?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function run(action: () => Promise<void>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      after?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const problem = categoryNameError(name, categories, category?.id);
    if (problem) {
      setError(problem);
      return;
    }
    const cleanIcon = icon.trim() || null;
    if (category) {
      void run(() => actions.updateCategory(category.id, { name: name.trim(), icon: cleanIcon }), onDone);
    } else {
      void run(
        () => actions.addCategory(name, cleanIcon),
        () => {
          setName('');
          setIcon('');
        },
      );
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex gap-2">
        <input
          aria-label="Icon (an emoji)"
          placeholder="🙂"
          value={icon}
          maxLength={8}
          onChange={(e) => setIcon(e.target.value)}
          className={`${inputClass.replace('w-full', 'w-16')} shrink-0 text-center`}
        />
        <input
          aria-label="Category name"
          placeholder="Name, like Kids or Pets"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          className={`${inputClass} min-w-0`}
        />
        {!category && (
          <button type="submit" disabled={busy} className={`${primaryButton} shrink-0`}>
            Add
          </button>
        )}
      </div>
      {category && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => (confirmingDelete ? void run(() => actions.deleteCategory(category.id), onDone) : setConfirmingDelete(true))}
            onBlur={() => setConfirmingDelete(false)}
            className={cls(dangerButton, 'px-2', confirmingDelete && 'bg-red-50')}
          >
            {confirmingDelete ? 'Tap again to delete' : 'Delete'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => actions.updateCategory(category.id, { archived: !category.archived }), onDone)}
            className="rounded-xl px-2 py-2.5 font-medium text-stone-600 hover:bg-stone-100"
          >
            {category.archived ? 'Show' : 'Hide'}
          </button>
          <span className="flex-1" />
          <button type="button" disabled={busy} onClick={onDone} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primaryButton}>
            Save
          </button>
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

// ─── Rules ───────────────────────────────────────────────────────────────────

function RulesTab({ categories, rules, actions }: Pick<Props, 'categories' | 'rules' | 'actions'>) {
  const [error, setError] = useState<string | null>(null);
  const sorted = [...rules].sort((a, b) => a.keyword.localeCompare(b.keyword));
  const byId = new Map(categories.map((c) => [c.id, c]));

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-stone-600">
        Notes that contain one of these phrases get its category automatically. Your rules come before the app's built-in
        list.
      </p>
      <p className="text-sm text-stone-600">
        When neither recognizes a note, the app sends just that note to Anthropic's Claude to pick a category, and
        usually adds a rule for it (marked "Learned automatically") so next time it's instant. Pick a category yourself,
        or "No category", to skip that.
      </p>
      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500">
          No rules yet. When you change an entry's category, the app offers to remember it.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {sorted.map((rule) => (
            <li key={rule.keyword} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate">“{rule.keyword}”</span>
                {rule.source === 'ai' && <span className="block text-xs text-stone-500">Learned automatically</span>}
              </span>
              <CategorySelect
                label={`Category for “${rule.keyword}”`}
                categories={categories}
                value={rule.category_id}
                onChange={(id) => void run(() => actions.saveRule(rule.keyword, id))}
                byId={byId}
              />
              <button
                type="button"
                aria-label={`Delete the rule for “${rule.keyword}”`}
                onClick={() => void run(() => actions.deleteRule(rule.keyword))}
                className="rounded-lg px-2 py-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <AddRuleForm categories={categories} rules={rules} actions={actions} byId={byId} />
    </div>
  );
}

function CategorySelect({
  label,
  categories,
  value,
  onChange,
  byId,
}: {
  label: string;
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
  byId: Map<string, Category>;
}) {
  const current = byId.get(value);
  const options = categories.filter((c) => !c.archived || c.id === value);
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="max-w-[45%] rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-base"
    >
      {!current && <option value={value}>(deleted)</option>}
      {options.map((c) => (
        <option key={c.id} value={c.id}>
          {categoryText(c)}
          {c.archived ? ' (hidden)' : ''}
        </option>
      ))}
    </select>
  );
}

function AddRuleForm({
  categories,
  rules,
  actions,
  byId,
}: Pick<Props, 'categories' | 'rules' | 'actions'> & { byId: Map<string, Category> }) {
  const active = categories.filter((c) => !c.archived);
  const [phrase, setPhrase] = useState('');
  const [chosenId, setCategoryId] = useState('');
  // Default to the first category, and recover if the chosen one was hidden or deleted meanwhile.
  const categoryId = active.some((c) => c.id === chosenId) ? chosenId : (active[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    const parsed = parseRuleKeyword(phrase);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    if (!byId.has(categoryId)) {
      setError('Pick a category.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await actions.saveRule(parsed.keyword, categoryId);
      setPhrase('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const existing = rules.find((r) => {
    const parsed = parseRuleKeyword(phrase);
    return 'keyword' in parsed && r.keyword === parsed.keyword;
  });

  return (
    <form
      className="flex flex-col gap-2 rounded-xl bg-stone-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <h3 className="text-sm font-medium text-stone-700">Add a rule</h3>
      <input
        aria-label="Phrase to look for in notes"
        placeholder="A word or phrase, like olive garden"
        value={phrase}
        maxLength={60}
        onChange={(e) => setPhrase(e.target.value)}
        className={inputClass}
      />
      <div className="flex gap-2">
        <select
          aria-label="Category for the new rule"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={inputClass}
        >
          {active.map((c) => (
            <option key={c.id} value={c.id}>
              {categoryText(c)}
            </option>
          ))}
        </select>
        <button type="submit" disabled={busy} className={`${primaryButton} shrink-0`}>
          Add
        </button>
      </div>
      {existing && (
        <p className="text-xs text-amber-700">
          This replaces the existing rule for “{existing.keyword}” ({categoryText(byId.get(existing.category_id) ?? { name: 'deleted', icon: null })}).
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
