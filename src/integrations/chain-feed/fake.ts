import type { ChainFeed, FeedChain } from './adapter';

// Fixtures for local runs and CI only (env.dataMode is never `fake` in production). The figures are made up, differ by
// chain so pages differ, and name themselves as fixtures in the source.
const SOURCE = 'Test fixture (not real data)';
export function fixtureFacts(slug: string, today = new Date().toISOString().slice(0, 10)): FeedChain {
  let h = 7; for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const f = (value: unknown) => ({ value, source: SOURCE, as_of: today });
  return { slug, facts: {
    median_fee_usd: f(Number((0.0005 + (h % 400) / 1000).toFixed(4))), block_time_s: f(Number((0.4 + (h % 120) / 10).toFixed(1))),
    tvl_usd: f(1_000_000_000 + h * 1_000_000), dex_volume_30d_usd: f(5_000_000_000 + h * 3_000_000),
    top_dexes: f([{ name: `Fixture Dex ${slug.slice(0, 3).toUpperCase()}`, volume_30d_usd: 2_000_000_000 + h * 1000 }, { name: `Sample Swap ${h % 97}`, volume_30d_usd: 900_000_000 }])
  } };
}
export const fakeChainFeed: ChainFeed = { mode: 'fake', read: async (_url, chains) => chains.map((c) => fixtureFacts(c)) };
