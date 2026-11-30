// Shared Tailwind class strings, so inputs and buttons look the same everywhere.

export function cls(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

// text-base (16px) stops iOS Safari from zooming in when an input is focused.
export const inputClass =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none transition ' +
  'placeholder:text-stone-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20';

export const primaryButton =
  'inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white transition ' +
  'hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';

export const secondaryButton =
  'inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 font-medium ' +
  'text-stone-700 transition hover:bg-stone-50 disabled:opacity-50';

export const dangerButton =
  'inline-flex items-center justify-center rounded-xl px-4 py-2.5 font-medium text-red-600 transition ' +
  'hover:bg-red-50 disabled:opacity-50';

export const card = 'rounded-2xl bg-white shadow-sm ring-1 ring-stone-200';
