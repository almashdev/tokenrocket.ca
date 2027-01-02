import { longDate } from '../../lib/dates.ts';
// How figures read on a page: plain words, no false precision.
const trim = (n: number, digits: number) => n.toFixed(digits).replace(/\.?0+$/, '');
/** $1.2 billion, $340 million, $15,000, $0.0012: the size picks the unit. */
export function usd(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n >= 1e9) return `$${trim(n / 1e9, n >= 1e10 ? 0 : 1)} billion`;
  if (n >= 1e6) return `$${trim(n / 1e6, n >= 1e7 ? 0 : 1)} million`;
  if (n >= 100) return `$${Math.round(n).toLocaleString('en-CA')}`;
  if (n >= 1) return `$${trim(n, 2)}`;
  if (n === 0) return '$0';
  // small fees: two significant digits
  const d = Math.min(8, Math.max(2, 1 - Math.floor(Math.log10(n))));
  return `$${trim(n, d)}`;
}
export const money = (cents: number, currency: string): string => `${currency === 'USD' ? 'US$' : currency === 'CAD' ? 'CA$' : `${currency} `}${Math.round(cents / 100).toLocaleString('en-CA')}`;
export const seconds = (n: number): string => (n < 1 ? `${trim(n, 2)} seconds` : n === 1 ? '1 second' : `${trim(n, 1)} seconds`);
export const day = (iso: string): string => longDate(iso.slice(0, 10));
export const list = (xs: readonly string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const weeks = (a: number, b: number): string => (a === b ? `${a} week${a === 1 ? '' : 's'}` : `${a} to ${b} weeks`);
/** "(source, November 13, 2026)": every live figure names where it came from and the day it describes. */
export const cite = (f: { source: string; as_of: string }): string => `(${f.source}, ${day(f.as_of)})`;
/** The first sentence that fits a description; the last one is cut at a word when none does. */
export const fit = (forms: readonly string[], max = 158): string => forms.find((f) => f.length <= max) ?? `${forms[forms.length - 1]!.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[.,;:]$/, '')}.`;
