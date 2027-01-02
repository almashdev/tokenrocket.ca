import { NextResponse, type NextRequest } from 'next/server';
import { applySecurity, createShield, crossSiteRefusal, crossSiteWriteRefused, DEFAULT_PORTAL_SEGMENTS, newNonce, shieldResponse, unusedFrameworkPath } from '@almash/kit/security';
import { CHECK_EVERY_S, applyCheck, clearCookieHeader, cookieName, open, seal, setCookieHeader, type CheckReply } from '@almash/kit/sso';
import { signRequest } from '@almash/kit/internal';
import { mustNotIndex } from '@almash/kit/seo';
import { env } from '@/lib/env';
import { guestHost, guestRoute } from '@/lib/guest-host';
import { SCHEMA_MARKER, SLUG } from '@/lib/schema-marker';

// Every request passes here first: framework paths we do not use, writes from other sites, crawlers on portal pages,
// the staff session's five minute hub check, then the nonce CSP and the other security headers on the way out.
const { shield } = createShield({ portalSegments: [...DEFAULT_PORTAL_SEGMENTS, 'my-request', 'unsubscribe', 'proposal', 'pay', 'review', 'approve', 'r', 'sign'], queryViewPattern: /^\/(services|cost|contact|careers)(\/|$)/ });
const PRIVATE = [/^\/(my-request|unsubscribe|proposal|pay|review|approve|r|sign|account)(\/|$)/];
const COOKIE = cookieName(SLUG);
const LOCAL_FN = 'break_glass';

async function hubCheck(sid: string): Promise<CheckReply | null> {
  const base = process.env.HUB_INTERNAL_URL, id = process.env.HUB_KEY_ID, secret = process.env.HUB_KEY_SECRET;
  if (!base || !id || !secret) return null;
  const path = '/internal/v1/sso/check', body = JSON.stringify({ sid });
  try {
    const r = await fetch(base.replace(/\/$/, '') + path, { method: 'POST', body, signal: AbortSignal.timeout(3000), cache: 'no-store',
      headers: { 'content-type': 'application/json', ...signRequest({ keyId: id, secret, method: 'POST', pathAndQuery: path, body }) } });
    return r.ok ? ((await r.json()) as CheckReply) : null;
  } catch { return null; }
}

export async function proxy(req: NextRequest): Promise<Response> {
  const url = req.nextUrl;
  const path = url.pathname;
  const base = { 'x-almash-schema': SCHEMA_MARKER };
  if (unusedFrameworkPath(path)) return new Response('Not found', { status: 404, headers: base });
  // Behind Caddy the request's own address is the container's: the host the visitor used is X-Forwarded-Host. Comparing the
  // Origin with the container address refused every browser POST.
  const seenHost = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? url.host;
  if (crossSiteWriteRefused(req.method, `${url.protocol}//${seenHost}${path}`, req.headers.get('origin'), req.headers.get('sec-fetch-site'), ['/api/webhooks/', '/api/tick', '/api/unsubscribe', '/internal/', '/api/m/'])) return crossSiteRefusal(base);
  const s = shield(req.method, req.url, req.headers.get('user-agent'));
  if (s.kind !== 'pass') return shieldResponse(s, base);

  // a person's own domain (REQ-115) shows their page at "/"; every other page is on the site's own address
  const guest = guestHost(seenHost, env.appUrl), at = guest ? guestRoute(path, guest) : 'pass';
  if (at === 'site') return NextResponse.redirect(env.appUrl + path, { status: 307, headers: base });

  // while an Admin views an account (0165) no private link of a client or an investor opens in this browser, and nothing is sent to one:
  // those links sign, pay or answer by themselves. The pages of the account refuse their own writes, and the database refuses them again
  if (req.cookies.has('tr_view_as') && (path === '/account/join' || /^\/(proposal|pay|approve|review|my-request|sign)\//.test(path) || /^\/(investor\/in|account\/almash)\//.test(path) || (path.startsWith('/investor') && req.method !== 'GET'))) {
    return req.method === 'GET' ? NextResponse.redirect(new URL('/account/viewing?link=1', env.appUrl), { status: 307, headers: base }) : new Response('You are viewing this account. Nothing can be changed here.', { status: 403, headers: base });
  }

  // client account pages need the client session: no client cookie at all is a real 307 to sign-in here (the account
  // layout checks the session itself, above the skeleton's Suspense boundary)
  if (/^\/account(\/|$)/.test(path) && !/^\/account\/(sign-in|verify|join|almash|documents|files|invoices|statement)(\/|$)/.test(path) && !/\/calendar$/.test(path) && !req.cookies.has('tr_client') && !req.cookies.has('tr_view_as')) {
    const to = new URL('/account/sign-in', req.url); to.searchParams.set('next', path);
    return NextResponse.redirect(to, { status: 307, headers: base });
  }

  // staff session: ask the hub every five minutes; an inactive answer ends the session at once
  let setCookie: string | null = null;
  const secret = process.env.SESSION_SECRET;
  if ((path === '/staff' || path.startsWith('/staff/') || path === '/admin' || path.startsWith('/admin/')) && secret) {
    const session = await open(req.cookies.get(COOKIE)?.value, secret);
    const nowS = Math.floor(Date.now() / 1000);
    if (session && !session.functions.includes(LOCAL_FN) && nowS - session.checked_at >= CHECK_EVERY_S) {
      const reply = await hubCheck(session.sid);
      if (reply) {
        const next = applyCheck(session, reply, nowS);
        if (!next) { const out = NextResponse.redirect(new URL('/sign-in?ended=1', req.url)); out.headers.append('set-cookie', clearCookieHeader(SLUG)); return out; }
        setCookie = setCookieHeader(SLUG, await seal(next, secret), Math.max(1, next.exp - nowS));
      }
    }
  }

  const nonce = newNonce();
  const headers = new Headers(req.headers);
  const https = url.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const csp = new Headers();
  // the PDF pages: pdf.js reads some scanned pictures (JPEG 2000) with WebAssembly. Without it such a page shows blank.
  // The list is in it too: a new document opens from there without a page load, with the rules the list came with.
  const wasm = /^\/(sign|staff\/to-sign|vendor\/pdfjs)(\/|$)/.test(path);
  applySecurity(csp, { nonce, wasm, turnstile: !!process.env.TURNSTILE_SITE_KEY, upgrade: https });
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', csp.get('Content-Security-Policy')!);
  headers.set('x-pathname', path);
  const res = at === 'page' ? NextResponse.rewrite(new URL(`/p/${guest}`, req.url), { request: { headers } }) : NextResponse.next({ request: { headers } });
  csp.forEach((v, k) => { if (k !== 'x-nonce') res.headers.set(k, v); });
  // crypto only: no page here opens a browser payment sheet, and no payment company is named
  res.headers.set('permissions-policy', (csp.get('permissions-policy') ?? '').replace(/payment=\([^)]*\)/, 'payment=()'));
  res.headers.set('x-almash-schema', SCHEMA_MARKER);
  if (mustNotIndex(path, PRIVATE) || process.env.APP_ENV === 'staging') res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (setCookie) res.headers.append('set-cookie', setCookie);
  return res;
}

export const config = { matcher: ['/((?!_next/static|images/|live-map/|icon.svg|apple-icon.png|icon-).*)'] };
