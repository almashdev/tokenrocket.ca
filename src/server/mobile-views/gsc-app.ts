import 'server-only';
import { safeEqual } from '@almash/kit/auth';
import { pickGsc } from '@/integrations/gsc/adapter';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { gscFinish } from '../gsc-connect';
import { refuse, type Ctx } from './index';
import type { ActResult } from '@almash/kit/native-app/view';
import { gscFlowFor, openGscFlow, sealGscFlow } from './gsc-flow';

// Admin > SEO > Connect Search Console in the app (REQ-094), the same safe hand-off as the staff sign-in. Google's consent
// screen is Google's, so it opens in the phone's own browser (Linking, never a WebView), where the Admin's Google sign-in lives.
//
// 1. App: act gsc_connect on /admin/seo. The server makes a secret verifier (kept by the app, never in a URL) and a signed
//    flow that carries its hash and the Admin's id, and answers the address to open: /sso/gsc?f=<flow> (outside the
//    universal links, so it opens in the browser).
// 2. GET /sso/gsc shows a plain confirm page; nothing happens until the person taps. The POST sets the same short state
//    cookie the website's Connect sets and goes to Google's screen with state app.<n>.
// 3. Google comes back to the website's own /admin/seo/callback. With an app state it checks the cookie (the same browser
//    that started), clears it and sends Google's code to the app by the universal link https://tokenrocket.ca/app/seo-callback.
// 4. App: act gsc_finish { code, f, verifier }. The flow must be fresh, for this Admin, used once, and the verifier must be
//    the one it was made with; then the website's own last step (src/server/gsc-connect.ts) trades the code and stores the token.
const COOKIE = '__Host-tokenrocket_gsc';
const secret = () => env.sessionSecret ?? refuse('refused', 'Sign-in is not set up on this server yet.', 503);
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : '');
const esc = (v: string) => v.replace(/[^A-Za-z0-9_.~-]/g, '');
const back = (q: Record<string, string>) => new Response(null, { status: 302, headers: { location: `${env.appUrl}/app/seo-callback?${new URLSearchParams(q)}`, 'cache-control': 'no-store', 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` } });

export async function gscConnect(c: Ctx): Promise<ActResult> {
  if (!(await pickGsc()).consentUrl('check')) return refuse('refused', 'The Google app keys are not on the server yet. See the owner steps, then connect.', 422);
  const { f, state, verifier } = sealGscFlow(c.staff!.id, secret());
  return { handoff: { url: `${env.appUrl}/sso/gsc?f=${encodeURIComponent(f)}`, state, keep: { f, verifier }, path: '/admin/seo', finish: 'gsc_finish' } };
}

export async function gscFinishApp(c: Ctx): Promise<ActResult> {
  const bad = 'That connection did not finish. Press Connect again.';
  const flow = gscFlowFor(str(c.body.f, 600), str(c.body.verifier, 100), c.staff!.id, secret());
  if (!flow) return refuse('refused', bad);
  if (!(await rpc<boolean>('sso_jti_remember', { p_jti: `gsc:${flow.n}`, p_expires: new Date(Date.now() + 15 * 60_000).toISOString() }))) return refuse('refused', bad);
  const err = await gscFinish(c.staff!.id, str(c.body.code, 2000));
  if (err) return refuse('refused', err, 422);
  return { message: 'Search Console is connected. The first sync runs within the hour.' };
}

/** GET /sso/gsc?f=<flow>: a plain confirm page. Nothing is set until the person taps the button. */
export function gscConfirmPage(req: Request): Response {
  const f = esc(new URL(req.url).searchParams.get('f') ?? '');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Connect Search Console for the TokenRocket app</title></head><body style="font-family:system-ui;background:#0A0A0A;color:#F4F3F7;padding:24px"><h1 style="font-size:22px">Connect Google Search Console for the TokenRocket app?</h1><p>Only continue if you just tapped Connect Search Console in the TokenRocket app. Use the Google account that owns the Search Console property for this domain.</p><form method="post" action="/sso/gsc?f=${f}"><button style="font-size:18px;padding:14px 20px;border-radius:12px;border:0;background:#EF4444;color:#14060D">Continue to Google</button></form></body></html>`;
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" } });
}

/** POST /sso/gsc?f=<flow>: the state cookie, then Google's consent screen. A stale flow goes back to the app with a problem. */
export async function gscToGoogle(req: Request): Promise<Response> {
  if (req.headers.get('origin') && req.headers.get('origin') !== new URL(env.appUrl).origin) return back({ problem: 'state' });
  const flow = openGscFlow(new URL(req.url).searchParams.get('f'), env.sessionSecret);
  if (!flow) return back({ problem: 'state' });
  const state = `app.${flow.n}`;
  const url = (await pickGsc()).consentUrl(state);
  if (!url) return back({ problem: 'setup', state: flow.n });
  return new Response(null, { status: 303, headers: { location: url, 'cache-control': 'no-store', 'set-cookie': `${COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}

/** /admin/seo/callback with an app state: the same cookie check as the website, then Google's code goes to the app. */
export function gscAppCallback(req: Request): Response {
  const u = new URL(req.url), state = u.searchParams.get('state') ?? '', code = u.searchParams.get('code') ?? '';
  const kept = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.get('cookie') ?? '')?.[1] ?? '';
  const n = state.slice(4);
  if (!kept || !safeEqual(state, kept) || !/^[A-Za-z0-9_-]{10,64}$/.test(n)) return back({ problem: 'state' });
  if (!code) return back({ problem: 'google', state: n });
  return back({ code, state: n });
}
export const isAppState = (state: string | null) => !!state && state.startsWith('app.');
