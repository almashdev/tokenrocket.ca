import type { Rates } from './adapter';

// Fixtures for local runs and CI only (not market prices).
const FIXED: Record<string, Record<string, string>> = { bitcoin: { usd: '100000', cad: '140000' }, ethereum: { usd: '4000', cad: '5600' }, tether: { usd: '1', cad: '1.4' }, 'usd-coin': { usd: '1', cad: '1.4' } };
export const fakeRates: Rates = {
  mode: 'fake', source: 'fixture',
  async rate(id, cur) { const r = FIXED[id]?.[cur]; if (!r) throw new Error('RateMissing'); return r; }
};
