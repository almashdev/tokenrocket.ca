import 'server-only';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { newLinkToken } from '@/lib/link-token';
import { payPageFaults } from '@/lib/pay-page-check';

// Once an hour the site opens its own payment page from the outside, the way a client does, and checks that nobody
// added a script or took away a protection on the way (a proxy setting, a broken deploy, an injected tag). A fault
// fails the job, and a failed job tells the Admins. A made-up link gives the frame every payment page has and
// shows no invoice; what the page itself adds comes from our own build.
export async function payPageJob(): Promise<string> {
  if (!env.isProd) return 'not in production';
  const get = (path: string) => fetch(env.appUrl + path, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  // before the public name points at this server there is nothing of ours to look at
  const biz = await get('/api/health').then((r) => r.json() as Promise<{ biz?: string }>).catch(() => null);
  if (biz?.biz !== SLUG) return 'the public name does not open this site yet';
  const r = await get(`/pay/${newLinkToken()}`);
  if (r.status === 429 || r.status >= 500) return `not looked at: the site answered ${r.status}`;   // a restart; the next hour looks again
  const faults = payPageFaults(r.headers, await r.text());
  if (faults.length) { console.error('pay page:', faults.join(' | ')); throw new Error('PaymentPageChanged'); }
  return 'as it should be';
}
