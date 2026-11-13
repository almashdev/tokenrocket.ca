import 'server-only';
import { pickChainFeed } from '@/integrations/chain-feed/adapter';
import { rpc } from '@/lib/db/repo';

/** Hourly: read the chain data feed named in settings for the switched-on chains and store what the database accepts.
 *  A feed that cannot be read raises a site alert (and the job fails, so the tick reports it too). */
export async function chainFeedJob(): Promise<{ stored: number; refused: number } | { skipped: string }> {
  const b = await rpc<{ url: string | null; chains: string[] }>('seo_feed_begin');
  if (!b.chains.length) return { skipped: 'no chain is switched on' };
  const feed = await pickChainFeed();
  let chains;
  try { chains = await feed.read(b.url ?? '', b.chains); }
  catch (e) { await rpc('seo_feed_save', { p: { ok: false } }); throw new Error(e instanceof Error ? e.message.split(' ')[0] : 'FeedError'); }
  if (!chains) return { skipped: 'no feed address is set' };
  return rpc<{ stored: number; refused: number }>('seo_feed_save', { p: { chains } });
}
