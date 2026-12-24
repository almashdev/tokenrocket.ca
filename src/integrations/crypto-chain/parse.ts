import type { SeenTransfer, Watch } from './adapter';

// What each explorer answers, read into transfers to one watched address. Pure functions (tested with fixtures in
// parse.test.ts). Anything not in shape is left out, never guessed.
type J = Record<string, unknown>;
const obj = (v: unknown): J => (v && typeof v === 'object' ? (v as J) : {});
/** The list an answer must hold. An answer of another shape is a network we could not read, never "nothing arrived". */
export const must = (v: unknown): unknown[] => { if (!Array.isArray(v)) throw new Error('WatcherShape'); return v; };
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const int = (v: unknown): number | null => { const n = Number(str(v)); return Number.isSafeInteger(n) && str(v) !== '' ? n : null; };
const units = (v: unknown): string | null => (/^\d{1,78}$/.test(str(v)) && BigInt(str(v)) > 0n ? BigInt(str(v)).toString() : null);
const iso = (sec: number | null): string => new Date(sec ? sec * 1000 : Date.now()).toISOString();
const after = (w: Watch, at: string) => Date.parse(at) >= Date.parse(w.since);

/** Esplora (Bitcoin): /address/:a/txs and the tip height. One transfer per output paying the address. */
export function esploraTransfers(txs: unknown, tip: number, w: Watch): SeenTransfer[] {
  const out: SeenTransfer[] = [];
  if (!Number.isSafeInteger(tip) || tip < 1) throw new Error('WatcherShape');
  for (const raw of must(txs)) {
    const tx = obj(raw), status = obj(tx.status), txid = str(tx.txid).toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(txid)) continue;
    const height = status.confirmed === true ? int(status.block_height) : null;
    const at = iso(int(status.block_time));
    if (!after(w, at)) continue;
    arr(tx.vout).forEach((o, i) => {
      const v = obj(o), u = units(v.value);
      if (str(v.scriptpubkey_address) !== w.address || !u) return;
      out.push({ asset_code: w.asset_code, tx_hash: txid, idx: i, to: w.address, from: null, units: u, block: height, confirmations: height !== null ? Math.max(tip - height + 1, 0) : 0, at });
    });
  }
  return out;
}

/** Explorer API in the common account module shape (EVM chains): tokentx for a token, txlist for the chain's coin. */
export function evmTransfers(result: unknown, w: Watch): SeenTransfer[] {
  const out: SeenTransfer[] = [], perTx = new Map<string, number>();
  for (const raw of must(result)) {
    const r = obj(raw), hash = str(r.hash).toLowerCase(), u = units(r.value);
    if (!/^0x[0-9a-f]{64}$/.test(hash) || !u || str(r.to).toLowerCase() !== w.address.toLowerCase()) continue;
    if (w.contract ? str(r.contractAddress).toLowerCase() !== w.contract.toLowerCase() : (str(r.isError) !== '0' || str(r.input) !== '0x' && str(r.input) !== '')) continue;
    const at = iso(int(r.timeStamp));
    if (!after(w, at)) continue;
    const n = perTx.get(hash) ?? 0; perTx.set(hash, n + 1);
    out.push({ asset_code: w.asset_code, tx_hash: hash, idx: int(r.logIndex) ?? n, to: w.address, from: str(r.from).toLowerCase() || null, units: u, block: int(r.blockNumber),
      confirmations: Math.max(int(r.confirmations) ?? 0, 0), at });
  }
  return out;
}

/** TronGrid trc20 history (only_to); `confirmed` holds the ids the solidified list returned. */
export function tronTransfers(data: unknown, confirmed: ReadonlySet<string>, w: Watch): SeenTransfer[] {
  const out: SeenTransfer[] = [], perTx = new Map<string, number>();
  for (const raw of must(data)) {
    const r = obj(raw), id = str(r.transaction_id).toLowerCase(), u = units(r.value);
    if (!/^[0-9a-f]{64}$/.test(id) || !u || str(r.to) !== w.address || str(obj(r.token_info).address) !== w.contract || str(r.type) && str(r.type) !== 'Transfer') continue;
    const ms = int(r.block_timestamp), at = new Date(ms ?? Date.now()).toISOString();
    if (!after(w, at)) continue;
    const n = perTx.get(id) ?? 0; perTx.set(id, n + 1);
    out.push({ asset_code: w.asset_code, tx_hash: id, idx: n, to: w.address, from: str(r.from) || null, units: u, block: null, confirmations: confirmed.has(id) ? w.confirmations : 0, at });
  }
  return out;
}

/** One Solana transaction (jsonParsed): what the watched owner's token balance in the coin's mint went up by. */
export function solanaTransfer(tx: unknown, sig: { signature: string; slot: number; confirmationStatus?: string | null }, currentSlot: number, w: Watch): SeenTransfer | null {
  const t = obj(tx), meta = obj(t.meta);
  if (meta.err !== null && meta.err !== undefined) return null;
  const bal = (list: unknown) => arr(list).map(obj).filter((b) => str(b.owner) === w.address && str(b.mint) === w.contract)
    .reduce((s, b) => s + BigInt(units(obj(b.uiTokenAmount).amount) ?? '0'), 0n);
  const delta = bal(meta.postTokenBalances) - bal(meta.preTokenBalances);
  if (delta <= 0n || !/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig.signature)) return null;
  const at = iso(int(t.blockTime));
  if (!after(w, at)) return null;
  const confirmations = sig.confirmationStatus === 'finalized' ? w.confirmations : Math.min(Math.max(currentSlot - sig.slot + 1, 0), w.confirmations - 1);
  return { asset_code: w.asset_code, tx_hash: sig.signature, idx: 0, to: w.address, from: null, units: delta.toString(), block: sig.slot, confirmations, at };
}
