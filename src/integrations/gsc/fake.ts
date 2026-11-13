import type { GscConfig } from '@almash/kit/seo';
import type { GscAdapter } from './adapter';

// Search Console answered from fixtures, for local runs and CI. The figures are made up and say so in the account
// address; they never reach production (env.dataMode).
const PAGES: Array<[string, number, number, number, Array<[string, number, number]>]> = [
  ['/', 40, 900, 6.2, [['web3 growth agency', 20, 400], ['crypto marketing agency', 12, 300]]],
  ['/services/token-launch-strategy', 6, 420, 11.4, [['token launch strategy', 4, 260], ['token launch plan', 2, 160]]],
  ['/services/community-growth', 1, 310, 14.8, [['web3 community growth', 1, 310]]],
  ['/services/zealy-galxe-campaigns', 0, 180, 24.0, [['zealy campaign agency', 0, 180]]]
];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export function fakeGscFetch(origin: string): typeof fetch {
  const host = new URL(origin).hostname;
  const page = (p: string) => `https://${host}${p}`;
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as { dimensions?: string[]; inspectionUrl?: string }) : {};
    if (url.endsWith('/sites')) return json({ siteEntry: [{ siteUrl: `sc-domain:${host.replace(/^www\./, '')}`, permissionLevel: 'siteOwner' }] });
    if (url.includes('/searchAnalytics/query')) {
      const d = body.dimensions ?? [];
      const row = (keys: string[], clicks: number, impressions: number, position: number) => ({ keys, clicks, impressions, ctr: impressions ? clicks / impressions : 0, position });
      if (d.length === 0) return json({ rows: [{ clicks: 47, impressions: 1810, ctr: 47 / 1810, position: 10.3 }] });
      if (d.length === 1) return json({ rows: PAGES.map(([p, c, i, pos]) => row([page(p)], c, i, pos)) });
      return json({ rows: PAGES.flatMap(([p, , , pos, qs]) => qs.map(([q, c, i]) => row([page(p), q], c, i, pos))) });
    }
    if (url.includes('/sitemaps/')) return json({});
    if (url.includes('urlInspection')) {
      const path = new URL(body.inspectionUrl ?? origin).pathname;
      const indexed = path === '/' || path === '/services' || path.length % 2 === 0;
      return json({ inspectionResult: { indexStatusResult: indexed ? { coverageState: 'Submitted and indexed', verdict: 'PASS', lastCrawlTime: '2026-11-10T08:00:00Z' } : { coverageState: 'Discovered - currently not indexed', verdict: 'NEUTRAL' } } });
    }
    return json({ error: { message: 'not in the fixtures' } }, 404);
  }) as typeof fetch;
}
export function fakeGsc(c: GscConfig): GscAdapter {
  return { mode: 'fake', consentUrl: (state) => `${c.callbackUrl}?code=fake-code&state=${encodeURIComponent(state)}`,
    exchange: async () => ({ refreshToken: null, email: 'fixtures@example.test', scopeOk: true }), token: async () => 'fake-access-token', fetch: fakeGscFetch(c.origin) };
}
