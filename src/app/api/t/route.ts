import { cleanBeacon, cleanBeat, isBeat, isBot, MAX_BEACON_BYTES } from '@almash/kit/track';
import { rpc } from '@/lib/db/repo';
import { countryOf, rateKey } from '@/server/request';
import { visitFrom } from '@/server/live-map';

// The first-party beacon. Bots are dropped; the batch is cleaned to known event kinds and short details before the
// database sees it; the address is never stored (only a salted daily hash keys the rate limit).
export const dynamic = 'force-dynamic';
const done = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
export async function POST(req: Request): Promise<Response> {
  const ua = req.headers.get('user-agent');
  if (isBot(ua, process.env.APP_ENV !== 'production')) return done();
  const raw = await req.text();
  if (!raw || raw.length > MAX_BEACON_BYTES) return done();
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return done(); }
  // still on the page: the live map only
  if (isBeat(body)) { const h = cleanBeat(body); if (h) await visitFrom(req.headers, h); return done(); }
  const b = cleanBeacon(body, ua);
  if (!b) return done();
  // the map follows only what the counter took: it holds one address to 600 batches an hour
  try { if ((await rpc<{ ok: boolean }>('track', { p: b, p_rate_key: await rateKey(req.headers), p_country: countryOf(req.headers) })).ok) await visitFrom(req.headers, b); } catch { /* a beacon never fails a page */ }
  return done();
}
