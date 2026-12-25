import 'server-only';
import { env } from '@/lib/env';
import type { ChainWatcher, SeenTransfer, Watch } from './adapter';
import { esploraTransfers, evmTransfers, must, solanaTransfer, tronTransfers } from './parse';

// Public, read-only endpoints. Each base address can be pointed elsewhere (a paid plan, a self-hosted node) with its
// env var; an API key, when a provider asks for one, goes in the matching *_KEY variable on the server only.
const BASE: Record<string, [string, string]> = {
  bitcoin: ['CRYPTO_BITCOIN_API', 'https://mempool.space/api'],
  ethereum: ['CRYPTO_ETHEREUM_API', 'https://eth.blockscout.com/api'],
  base: ['CRYPTO_BASE_API', 'https://base.blockscout.com/api'],
  tron: ['CRYPTO_TRON_API', 'https://api.trongrid.io'],
  solana: ['CRYPTO_SOLANA_RPC', 'https://api.mainnet-beta.solana.com']
};
const base = (chain: string) => { const [k, d] = BASE[chain] ?? ['', '']; const u = (env.raw(k) ?? d).replace(/\/$/, ''); if (!/^https:\/\//.test(u)) throw new Error('WatcherAddress'); return u; };
async function json(url: string, init: RequestInit = {}): Promise<unknown> {
  const r = await fetch(url, { ...init, headers: { accept: 'application/json', ...(init.headers ?? {}) }, signal: AbortSignal.timeout(12_000), cache: 'no-store', redirect: 'error' });
  if (!r.ok) throw new Error(`WatcherStatus ${r.status}`);
  const text = await r.text();
  if (text.length > 2_000_000) throw new Error('WatcherTooLarge');
  return JSON.parse(text);
}
async function rpc(url: string, method: string, params: unknown[]): Promise<unknown> {
  const d = await json(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }) as { result?: unknown; error?: unknown };
  if (d.error) throw new Error('WatcherRpc');
  return d.result;
}

async function bitcoin(w: Watch): Promise<SeenTransfer[]> {
  const b = base('bitcoin');
  const [txs, tip] = await Promise.all([json(`${b}/address/${encodeURIComponent(w.address)}/txs`), json(`${b}/blocks/tip/height`)]);
  return esploraTransfers(txs, Number(tip), w);
}
async function evm(w: Watch): Promise<SeenTransfer[]> {
  const key = env.raw('CRYPTO_EVM_API_KEY');
  const q = new URLSearchParams({ module: 'account', action: w.contract ? 'tokentx' : 'txlist', address: w.address, sort: 'desc', page: '1', offset: '100',
    ...(w.contract ? { contractaddress: w.contract } : {}), ...(key ? { apikey: key } : {}) });
  const d = await json(`${base(w.chain)}?${q}`) as { status?: string; message?: string; result?: unknown };
  if (d.status !== '1' && !/no transactions/i.test(d.message ?? '')) throw new Error('WatcherAnswer');
  if (d.status !== '1') return [];
  return evmTransfers(d.result, w);
}
async function tron(w: Watch): Promise<SeenTransfer[]> {
  const b = base('tron'), key = env.raw('CRYPTO_TRON_API_KEY'), headers: Record<string, string> = key ? { 'TRON-PRO-API-KEY': key } : {};
  const q = (confirmed: boolean) => `${b}/v1/accounts/${encodeURIComponent(w.address)}/transactions/trc20?` + new URLSearchParams({ only_to: 'true', limit: '100', contract_address: w.contract ?? '',
    min_timestamp: String(Date.parse(w.since)), ...(confirmed ? { only_confirmed: 'true' } : {}) });
  const [all, done] = await Promise.all([json(q(false), { headers }), json(q(true), { headers })]) as Array<{ data?: unknown }>;
  const ids = new Set((must(done?.data) as Array<{ transaction_id?: string }>).map((x) => String(x.transaction_id ?? '').toLowerCase()));
  return tronTransfers(all?.data, ids, w);
}
async function solana(w: Watch): Promise<SeenTransfer[]> {
  const url = base('solana');
  const accounts = await rpc(url, 'getTokenAccountsByOwner', [w.address, { mint: w.contract }, { encoding: 'jsonParsed', commitment: 'confirmed' }]) as { value?: Array<{ pubkey: string }> };
  const slot = Number(await rpc(url, 'getSlot', [{ commitment: 'confirmed' }]));
  if (!Number.isSafeInteger(slot)) throw new Error('WatcherShape');
  const out: SeenTransfer[] = [];
  for (const acct of (must(accounts?.value) as Array<{ pubkey: string }>).slice(0, 5)) {
    const sigs = await rpc(url, 'getSignaturesForAddress', [acct.pubkey, { limit: 50, commitment: 'confirmed' }]) as Array<{ signature: string; slot: number; err: unknown; blockTime: number | null; confirmationStatus?: string }>;
    for (const s of sigs ?? []) {
      if (s.err || (s.blockTime && s.blockTime * 1000 < Date.parse(w.since))) continue;
      const tx = await rpc(url, 'getTransaction', [s.signature, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }]);
      const t = solanaTransfer(tx, s, slot, w);
      if (t) out.push(t);
    }
  }
  return out;
}

export const realChainWatcher: ChainWatcher = {
  mode: 'live',
  async incoming(w) {
    switch (w.chain) {
      case 'bitcoin': return bitcoin(w);
      case 'ethereum': case 'base': return evm(w);
      case 'tron': return tron(w);
      case 'solana': return solana(w);
      default: return [];
    }
  }
};
