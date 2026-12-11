// Money is always integer cents. Convert only at the edges: parsing input and formatting output.

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 115760 → "$1,157.60", -575 → "-$5.75" */
export function formatMoney(cents: number): string {
  return usd.format(cents / 100);
}

/**
 * Parses what someone types into an amount field. Accepts "12", "12.5", "$1,234.56", ".99".
 * Returns cents, or null if the input isn't a non-negative amount with at most 2 decimals.
 */
export function parseMoney(input: string): number | null {
  const cleaned = input.replace(/[$,\s]/g, '');
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, whole = '', fraction = ''] = match;
  if (whole === '' && fraction === '') return null;
  const cents = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** 1250 → "12.50" (for pre-filling an input) */
export function centsToInput(cents: number): string {
  return (Math.abs(cents) / 100).toFixed(2);
}

/** Longest amount the amount fields accept: 9 digits, $9,999,999.99. */
const MAX_ENTRY_DIGITS = 9;
const wholeDollars = new Intl.NumberFormat('en-US');

/**
 * Amount fields fill in the decimal point like a cash register: the digits typed so far are
 * cents, so typing 2, 3, 6, 7 shows 0.02 → 0.23 → 2.36 → 23.67. Anything that isn't a digit
 * is ignored, which lets the formatted text be fed back in as you keep typing or delete.
 * Returns "" for no digits (or only zeros), so the placeholder shows.
 */
export function formatCentsEntry(typed: string): string {
  const digits = typed.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_ENTRY_DIGITS);
  if (!digits) return '';
  const cents = Number(digits);
  return `${wholeDollars.format(Math.floor(cents / 100))}.${String(cents % 100).padStart(2, '0')}`;
}
