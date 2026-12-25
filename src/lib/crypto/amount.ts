// Coin amounts as integers of the coin's smallest unit (bigint, never floating point), and the price of an invoice in a
// coin at a held rate. The database adds the unique tag in the last shown digits and checks the result again.

/** A decimal string as an integer scaled by 10^decimals ('1.5', 2 gives 150n). Refuses anything else, and more digits than the scale. */
export function parseUnits(text: string, decimals: number): bigint {
  const t = text.trim();
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) throw new Error(`not a plain decimal: ${t.slice(0, 40)}`);
  const frac = m[2] ?? '';
  if (frac.length > decimals) throw new Error('more decimals than the coin has');
  return BigInt(m[1]! + frac.padEnd(decimals, '0'));
}

/** An integer amount as the coin's decimal, trailing zeros dropped ('1.5'), or kept to `keep` decimals. */
export function formatUnits(units: bigint, decimals: number, keep = 0): string {
  const neg = units < 0n, s = (neg ? -units : units).toString().padStart(decimals + 1, '0');
  let frac = decimals ? s.slice(-decimals) : '';
  const whole = decimals ? s.slice(0, -decimals) : s;
  frac = frac.replace(/0+$/, '');
  if (frac.length < keep) frac = frac.padEnd(keep, '0');
  return (neg ? '-' : '') + whole + (frac ? '.' + frac : '');
}

const pow10 = (n: number) => 10n ** BigInt(n);
const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;

/** A price from a provider (a number in JSON) as an exact decimal string, at most 10 decimals, above zero. */
export function rateText(v: unknown): string | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > 1e12) return null;
  const s = v.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
  return s === '0' ? null : s;
}

/**
 * The coin amount for an invoice amount at a rate (invoice currency per one whole coin), rounded UP to the coin's shown
 * precision (tagDecimals), so the client never sends less than is due. The tag is added in that last digit later.
 */
export function quoteUnits(dueCents: number | bigint, rate: string, decimals: number, tagDecimals: number): bigint {
  if (tagDecimals > decimals) throw new Error('tag precision beyond the coin');
  const r = /^(\d+)(?:\.(\d+))?$/.exec(rate);
  if (!r) throw new Error('rate is not a plain decimal');
  const scale = (r[2] ?? '').length, rateScaled = BigInt(r[1]! + (r[2] ?? ''));
  if (rateScaled <= 0n) throw new Error('rate must be above zero');
  const due = BigInt(dueCents);
  if (due <= 0n) throw new Error('nothing is due');
  // units = due/100 * 10^decimals / rate, with rate = rateScaled / 10^scale
  const units = ceilDiv(due * pow10(decimals) * pow10(scale), rateScaled * 100n);
  const step = pow10(decimals - tagDecimals);
  return ceilDiv(units, step) * step;
}

/** What one quote is worth back in the invoice currency, in cents, rounded down (for display and checks). */
export function unitsToCents(units: bigint, rate: string, decimals: number): bigint {
  const r = /^(\d+)(?:\.(\d+))?$/.exec(rate);
  if (!r) throw new Error('rate is not a plain decimal');
  const scale = (r[2] ?? '').length, rateScaled = BigInt(r[1]! + (r[2] ?? ''));
  return (units * rateScaled * 100n) / (pow10(decimals) * pow10(scale));
}

export interface PayTo { chain: string; address: string; contract?: string | null; units: bigint; decimals: number }
const CHAIN_ID: Record<string, number> = { ethereum: 1, base: 8453 };
/**
 * The payment link a wallet app reads, with the exact amount (integers only, never a float), or null where the network has no
 * shared form (Tron): Bitcoin BIP 21, Ethereum and Base EIP-681 (a token is a transfer on its contract), Solana Pay.
 */
export function payLink(q: PayTo): string | null {
  switch (q.chain) {
    case 'bitcoin': return `bitcoin:${q.address}?amount=${formatUnits(q.units, q.decimals)}`;
    case 'ethereum': case 'base': {
      const at = CHAIN_ID[q.chain];
      return q.contract ? `ethereum:${q.contract}@${at}/transfer?address=${q.address}&uint256=${q.units}` : `ethereum:${q.address}@${at}?value=${q.units}`;
    }
    case 'solana': return `solana:${q.address}?amount=${formatUnits(q.units, q.decimals)}${q.contract ? `&spl-token=${q.contract}` : ''}`;
    default: return null;
  }
}
/** An address as people check it: the first and last characters. */
export const shortAddress = (a: string): string => (a.length > 14 ? `${a.slice(0, 6)}...${a.slice(-4)}` : a);
