import { LABELS, labelsOn, type Labels } from '../lib/labels';
import { cls } from '../lib/ui';

/** The 🎁 and ✈️ after a note, for entries with those labels. */
export function LabelMarks({ labels }: { labels: Labels }) {
  return labelsOn(labels).map((l) => (
    <span key={l.key} role="img" aria-label={l.name} title={l.name} className="shrink-0">
      {l.icon}
    </span>
  ));
}

interface CheckboxesProps {
  value: Labels;
  onChange: (value: Labels) => void;
  large?: boolean;
}

/** One checkbox per label. */
export function LabelCheckboxes({ value, onChange, large = false }: CheckboxesProps) {
  return LABELS.map((l) => (
    <label key={l.key} className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={value[l.key]}
        onChange={(e) => onChange({ ...value, [l.key]: e.target.checked })}
        className={cls('accent-emerald-600', large ? 'size-5' : 'size-4')}
      />
      {l.name}
    </label>
  ));
}
