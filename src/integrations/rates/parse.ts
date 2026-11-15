import { rateText } from '../../lib/crypto/amount.ts';

/** The simple price answer: { "<coin id>": { "<currency>": <number> } }. null when it is missing or not a sane price. */
export function simplePrice(d: unknown, rateId: string, currency: string): string | null {
  const coin = d && typeof d === 'object' ? (d as Record<string, unknown>)[rateId] : undefined;
  const v = coin && typeof coin === 'object' ? (coin as Record<string, unknown>)[currency] : undefined;
  return rateText(v);
}
