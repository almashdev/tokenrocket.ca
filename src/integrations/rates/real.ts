import 'server-only';
import { env } from '@/lib/env';
import type { Rates } from './adapter';
import { simplePrice } from './parse';

export const realRates: Rates = {
  mode: 'live', source: 'market',
  async rate(id, cur) {
    const base = (env.raw('CRYPTO_RATES_API') ?? 'https://api.coingecko.com/api/v3').replace(/\/$/, ''), key = env.raw('CRYPTO_RATES_KEY');
    if (!/^https:\/\//.test(base)) throw new Error('RatesAddress');
    const r = await fetch(`${base}/simple/price?${new URLSearchParams({ ids: id, vs_currencies: cur })}`, { headers: { accept: 'application/json', ...(key ? { 'x-cg-demo-api-key': key } : {}) },
      signal: AbortSignal.timeout(8000), cache: 'no-store', redirect: 'error' });
    if (!r.ok) throw new Error(`RatesStatus ${r.status}`);
    const rate = simplePrice(await r.json(), id, cur);
    if (!rate) throw new Error('RatesShape');
    return rate;
  }
};
