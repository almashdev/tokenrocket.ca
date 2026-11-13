import 'server-only';
import { env } from '@/lib/env';

// Chain data for the programmatic pages, behind one interface. The source is a setting (Admin > Settings > Seo, "Chain
// data feed"): an https address that answers
//   { "chains": [{ "slug": "solana", "facts": { "<key>": { "value": ..., "source": "who measured it", "as_of": "YYYY-MM-DD" } } }] }
// with the keys median_fee_usd (7 day median, US dollars a transaction), block_time_s, tvl_usd, dex_volume_30d_usd and
// top_dexes ([{ name, volume_30d_usd }], at most five). The database checks every value again and stores only what is
// sane, sourced and dated. With no address there is no feed and an Admin types figures by hand, with source and date.
export interface FeedFact { value: unknown; source: string; as_of: string }
export interface FeedChain { slug: string; facts: Record<string, FeedFact> }
export interface ChainFeed { mode: 'live' | 'fake'; read(url: string, chains: readonly string[]): Promise<FeedChain[] | null> }
export async function pickChainFeed(): Promise<ChainFeed> {
  return env.dataMode === 'fake' ? (await import('./fake')).fakeChainFeed : (await import('./real')).realChainFeed;
}
