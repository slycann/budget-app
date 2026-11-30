const COLORS = ['bg-sky-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500', 'bg-teal-500', 'bg-indigo-500'];

function colorFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

/** A colored circle with the first letter of the member's name: who added an entry. */
export function MemberBadge({ name }: { name: string | undefined }) {
  const label = name?.trim() || '?';
  return (
    <span
      title={label}
      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
        name ? colorFor(label) : 'bg-stone-400'
      }`}
    >
      {label[0].toUpperCase()}
    </span>
  );
}
