import type { ChainWatcher, SeenTransfer } from './adapter';

// Local runs and CI only: a chain in memory. The test-only pay buttons put a transfer here and raise its confirmations.
const g = globalThis as unknown as { __trFakeChain?: SeenTransfer[] };
const store = () => (g.__trFakeChain ??= []);
export function fakeSend(t: SeenTransfer): void {
  const s = store(), i = s.findIndex((x) => x.tx_hash === t.tx_hash && x.idx === t.idx);
  if (i >= 0) s[i] = t; else s.push(t);
}
export const fakeChainWatcher: ChainWatcher = {
  mode: 'fake',
  incoming: async (w) => store().filter((t) => t.asset_code === w.asset_code && t.to === w.address)
};
export function fakeConfirmAll(asset: string, address: string): void {
  for (const t of store()) if (t.asset_code === asset && t.to === address) { t.confirmations = 1000; t.block = 1; }
}
