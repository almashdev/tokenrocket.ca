import 'server-only';
import type { ChainFeed, FeedChain } from './adapter';

/** Reads the address from settings. null when no address is set; throws when the feed cannot be read or is not in shape. */
export const realChainFeed: ChainFeed = {
  mode: 'live',
  async read(url, chains) {
    if (!url) return null;
    if (!/^https:\/\//.test(url)) throw new Error('FeedAddress');
    const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error' });
    if (!r.ok) throw new Error(`FeedStatus ${r.status}`);
    const text = await r.text();
    if (text.length > 200_000) throw new Error('FeedTooLarge');
    const d = JSON.parse(text) as { chains?: unknown };
    if (!Array.isArray(d.chains)) throw new Error('FeedShape');
    const want = new Set(chains);
    return (d.chains as unknown[]).filter((c): c is FeedChain => !!c && typeof c === 'object' && typeof (c as FeedChain).slug === 'string' && want.has((c as FeedChain).slug) && !!(c as FeedChain).facts && typeof (c as FeedChain).facts === 'object').slice(0, 100);
  }
};
