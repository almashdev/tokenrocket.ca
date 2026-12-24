import 'server-only';
import { pickChainWatcher, type SeenTransfer, type Watch } from '@/integrations/crypto-chain/adapter';
import { rpc } from '@/lib/db/repo';
import { kickEmail } from '../email-pipeline';

/** Every minute: ask the chains about each watched address and coin, hand what arrived to the database, which matches,
 *  confirms and credits, then end rate windows and watches there. Nothing here can send funds. One chain
 *  that does not answer does not stop the others; the job then fails by name so the tick raises its alert. */
export async function cryptoWatchJob(): Promise<{ watched: number; seen: number } | { skipped: string }> {
  const list = await rpc<Watch[]>('crypto_watch_list');
  if (!list.length) { await rpc('crypto_tick'); await kickEmail(); return { skipped: 'nothing to watch' }; }
  const watcher = await pickChainWatcher();
  const seen: SeenTransfer[] = [], failed = new Set<string>();
  for (const w of list) {
    if (failed.has(w.chain)) continue;   // it did not answer a moment ago: do not wait for it again in this run
    try { seen.push(...(await watcher.incoming(w))); } catch { failed.add(w.chain); }
  }
  for (let i = 0; i < seen.length; i += 200) await rpc('crypto_transfers_save', { p: { transfers: seen.slice(i, i + 200) } });
  // a transfer on a network we could not read is not gone: tell the database before it looks for lost ones
  if (failed.size) await rpc('crypto_transfers_save', { p: { transfers: [], down: [...failed] } });
  await rpc('crypto_tick');
  await kickEmail();
  if (failed.size) throw new Error(`WatcherDown ${[...failed].sort().join(',')}`);
  return { watched: list.length, seen: seen.length };
}
