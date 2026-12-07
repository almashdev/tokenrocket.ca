import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { newToken, sha256Hex, type InvestorMe } from '@almash/kit/investor';
import { env } from '@/lib/env';
import { investorDeps } from '../investor';

// The investor's token for the app (REQ-094), made the same safe way as the client's: an HMAC-signed value (no JWT, no
// algorithm to confuse) that holds the investor portal's own session token and runs out after 30 days. The database
// session (app.investor_session, 30 days for the app) is checked on every call, so signing out, pausing or ending the
// investor stops the token at once. The form "i.<payload>.<mac>" never opens as a client token.
const DAYS = 30;
const mac = (payload: string) => createHmac('sha256', env.sessionSecret ?? '').update(`investor|${payload}`).digest('base64url');

export function sealInvestor(session: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ t: session, x: Math.floor(now / 1000) + DAYS * 86400 })).toString('base64url');
  return `i.${payload}.${mac(payload)}`;
}
/** The portal session token a signed investor token holds, or null (bad signature, past its time, another kind). */
export function openInvestor(value: string | undefined, now = Date.now()): string | null {
  if (!value || !env.sessionSecret) return null;
  const [kind, payload, sig] = value.split('.');
  if (kind !== 'i' || !payload || !sig) return null;
  const a = Buffer.from(mac(payload)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { t?: unknown; x?: unknown };
    return typeof p.t === 'string' && /^[A-Za-z0-9_-]{43}$/.test(p.t) && typeof p.x === 'number' && p.x * 1000 > now ? p.t : null;
  } catch { return null; }
}
const bearer = (req: Request) => /^Bearer ([\x21-\x7e]{40,400})$/.exec(req.headers.get('authorization') ?? '')?.[1];

export interface MobileInvestor { session: string; me: InvestorMe }
/** The investor behind the request's token while the database session is live, or null. */
export async function mobileInvestor(req: Request): Promise<MobileInvestor | null> {
  const t = openInvestor(bearer(req));
  if (!t) return null;
  const session = await sha256Hex(t);
  const me = await investorDeps().call<InvestorMe>('me', { session }).catch(() => null);
  return me ? { session, me } : null;
}

/** The emailed link (/investor/in/<token>) opened in the app: a 30-day session, returned as the app's signed token. */
export async function investorExchange(link: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(link)) return null;
  const s = await newToken();
  const r = await investorDeps().call<{ ok: boolean }>('sign_in_use', { link_sha256: await sha256Hex(link), session_sha256: s.sha256, days: '30' }).catch(() => ({ ok: false }));
  return r.ok ? sealInvestor(s.token) : null;
}
