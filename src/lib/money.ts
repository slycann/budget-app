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
