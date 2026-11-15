import 'server-only';
import { env } from '@/lib/env';

// The chain watcher, behind one interface: what arrived at one watched address in one coin, with its confirmations.
// Live: public explorer and RPC endpoints (env CRYPTO_*_API, defaults in real.ts; an optional key in CRYPTO_*_KEY).
// Read only: no key here can move funds, and none is ever needed.
export interface Watch { chain: string; asset_code: string; contract: string | null; decimals: number; address: string; since: string; confirmations: number }
export interface SeenTransfer { asset_code: string; tx_hash: string; idx: number; to: string; from: string | null; units: string; block: number | null; confirmations: number; at: string }
export interface ChainWatcher { mode: 'live' | 'fake'; incoming(w: Watch): Promise<SeenTransfer[]> }
export async function pickChainWatcher(): Promise<ChainWatcher> {
  return env.dataMode === 'fake' ? (await import('./fake')).fakeChainWatcher : (await import('./real')).realChainWatcher;
}
/** Local runs and CI only: the fake chain's controls (the test-only pay buttons). Refused in live data mode. */
export async function fakeChainControls(): Promise<typeof import('./fake')> {
  if (env.dataMode !== 'fake') throw new Error('not available');
  return import('./fake');
}
