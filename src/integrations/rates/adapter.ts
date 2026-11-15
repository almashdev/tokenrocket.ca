import 'server-only';
import { env } from '@/lib/env';

// Coin prices for quotes: the invoice currency per one whole coin, as an exact decimal string. Live: a public price API
// (env CRYPTO_RATES_API, optional CRYPTO_RATES_KEY). A stablecoin in its own currency is never asked: it is one to one.
export interface Rates { mode: 'live' | 'fake'; source: string; rate(rateId: string, currency: string): Promise<string> }
export async function pickRates(): Promise<Rates> {
  return env.dataMode === 'fake' ? (await import('./fake')).fakeRates : (await import('./real')).realRates;
}
