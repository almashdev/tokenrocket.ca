import { cleanBeacon, isBot, MAX_BEACON_BYTES } from '@almash/kit/track';
import { rpc } from '@/lib/db/repo';
import { countryOf, rateKey } from '@/server/request';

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
  const b = cleanBeacon(body, ua);
  if (!b) return done();
  try { await rpc('track', { p: b, p_rate_key: await rateKey(req.headers), p_country: countryOf(req.headers) }); } catch { /* a beacon never fails a page */ }
  return done();
}
