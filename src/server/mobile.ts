import 'server-only';
import { after } from 'next/server';
import { uploadKey } from '@almash/kit/uploads/server';
import { DbError, rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { linkTokenHash, newLinkToken } from '@/lib/link-token';
import { appExchange, appStart } from './almash-login';
import { kickEmail } from './email-pipeline';
import { mobileVoice } from './mobile-voice';
import { clientOfToken, endClientToken, newClientToken } from './client-session';
import { countryOf, rateKey } from './request';
import { alertSeen } from './alert-seen';
import { find, type Ctx } from './mobile-views';
import { mobileStaff } from './mobile-views/staff-auth';
import { liveMapForApp } from './live-map';
import { glanceCard, glancePhone } from './glance';
import { mobileInvestor } from './mobile-views/account-investor';
import { staffExchange, staffSignOut, staffStart } from './mobile-views/staff-signin';
import './mobile-views/all';
import { ApiRefusal } from './mobile-views/refusal';
import { errorDoc } from './mobile-views/error-doc';
import { tidyDoc } from './mobile-views/tidy';
export { ApiRefusal };

// The mobile API for the TokenRocket app (apps/tokenrocket-native), clients only. One catch-all route. The bearer token is
// the same signed client id the browser cookie holds (HMAC, no JWT, so there is no algorithm to confuse), valid 30 days;
// the account is read from the database on every call, so a closed account ends access at once. Every call is rate limited
// per caller. Answers are { ok: true, data } or { ok: false, code, error }.
export const API_VERSION = 1;
export const MIN_BUILD = 1;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : '');
const UUID = /^[0-9a-f-]{36}$/;

async function client(req: Request): Promise<string> {
  const m = /^Bearer ([\x21-\x7e]{40,400})$/.exec(req.headers.get('authorization') ?? '');
  const id = m ? await clientOfToken(m[1]) : null;
  const me = id ? await rpc<{ id: string } | null>('client_me', { p_client: id }) : null;
  if (!id || !me) throw new ApiRefusal('auth', 'Sign in again.', 401);
  return id;
}

export async function handle(req: Request, path: string[]): Promise<{ status: number; body: unknown }> {
  try {
    const build = Number(req.headers.get('x-tr-build') ?? '0');
    if (build < MIN_BUILD) throw new ApiRefusal('update_app', 'Please update the TokenRocket app.', 426);
    const route = `${req.method} /${path.join('/')}`;
    const ip = await rateKey(req.headers);
    // sign-in tries have a count of their own, so looking around the app first never locks anyone out of signing in
    const auth = route.includes('/auth/');
    const okRate = await rpc<boolean>('rate_check', { p_key: `${auth ? 'ma' : 'm'}:${ip}`, p_max: auth ? 20 : 240, p_window: '1 minute' }).catch(() => false);
    if (!okRate) throw new ApiRefusal('rate', 'Too many tries. Wait a minute.', 429);
    if (route === 'GET /voice' || route === 'POST /voice') {
      const st = await mobileStaff(req).catch(() => null);
      return await mobileVoice(req, st?.id ?? await client(req).catch(() => null), !!st);
    }
    // a form with a file from the phone comes as multipart (a File value, its type read from the bytes by the act), the rest as JSON
    const multipart = /^multipart\/form-data/i.test(req.headers.get('content-type') ?? '');
    const body: Record<string, unknown> = req.method !== 'POST' ? {} : multipart ? Object.fromEntries((await req.formData().catch(() => new FormData())).entries()) : obj(await req.json().catch(() => null));
    let data: unknown;
    const vp = /^(GET|POST) \/v(\/.*)?$/.exec(route);
    if (vp) {
      const hit = find(vp[2] ?? '/');
      if (!hit) throw new ApiRefusal('not_found', 'That does not exist.', 404);
      const ctx: Ctx = { params: hit.params, query: new URL(req.url).searchParams, body, ip, key: uploadKey(req.headers), country: countryOf(req.headers) };
      if (hit.def.auth === 'client') ctx.client = await client(req);
      if (hit.def.auth === 'investor') { const iv = await mobileInvestor(req); if (!iv) throw new ApiRefusal('auth', 'Sign in again.', 401); ctx.investor = iv; }
      if (hit.def.auth === 'staff' || hit.def.auth === 'admin') {
        const st = await mobileStaff(req);
        if (!st) throw new ApiRefusal('auth', 'Sign in again.', 401);
        if (hit.def.auth === 'admin' && st.role !== 'admin') throw new ApiRefusal('refused', 'This page is for Admins.', 403);
        ctx.staff = st;
      }
      const act = ctx.query.get('act');
      if (act && vp[1] === 'POST') { const fn = hit.def.acts?.[act]; if (!fn) throw new ApiRefusal('bad_request', 'Unknown action.', 400); data = await fn(ctx); }
      else if (vp[1] === 'GET') {
        // the page a staff member opened in the app reads the alerts that point at it, as on the website
        if (ctx.staff) await alertSeen(ctx.staff.id, [], (vp[2] ?? '/') + new URL(req.url).search);
        data = tidyDoc(await hit.def.get(ctx), { dates: hit.def.auth !== 'public' && hit.def.auth !== 'client' });
      }
      else throw new ApiRefusal('bad_request', 'Unknown action.', 400);
    } else {
    const proj = /^(GET|POST) \/projects\/([0-9a-f-]{36})$/.exec(route);
    if (proj && proj[1] === 'GET') { const id = await client(req); data = await rpc('client_project', { p_client: id, p_project: proj[2] }); if (!data) throw new ApiRefusal('not_found', 'That project was not found.', 404); }
    else switch (route) {
      case 'GET /session': {
        // who this token is: roles decide which portals the app shows. No token is a visitor (public portal only).
        const bearer = /^Bearer ([\x21-\x7e]{40,400})$/.exec(req.headers.get('authorization') ?? '');
        const roles: string[] = [];
        const cid = bearer ? await clientOfToken(bearer[1]) : null;
        if (cid && (await rpc('client_me', { p_client: cid }))) roles.push('client');
        const st = await mobileStaff(req).catch(() => null);
        if (st) roles.push(`staff`, st.role);   // the id says whose files wait on the phone
        if (await mobileInvestor(req).catch(() => null)) roles.push('investor');
        data = { roles, ...(st ? { staff: st.id } : {}) }; break;
      }
      case 'GET /meta': data = { version: API_VERSION, min_build: MIN_BUILD, site: env.appUrl, help: `${env.appUrl}/contact`, privacy: `${env.appUrl}/privacy`, terms: `${env.appUrl}/terms` }; break;
      case 'POST /auth/link': {
        // same answer for every address, so nobody learns who has an account
        const email = str(body.email, 254).trim().toLowerCase();
        if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
          const token = newLinkToken();
          await rpc('client_link_begin', { p_email: email, p_token: token, p_token_sha256: await linkTokenHash(token), p_rate_key: ip });
          after(kickEmail);   // after the answer: a slower answer would tell who has an account
        }
        data = { sent: true }; break;
      }
      case 'POST /auth/exchange': {
        const t = str(body.token, 80);
        const id = /^[A-Za-z0-9_-]{20,64}$/.test(t) ? await rpc<string | null>('client_link_use', { p_token_sha256: await linkTokenHash(t) }).catch(() => null) : null;
        if (!id) throw new ApiRefusal('refused', 'That link does not work. Ask for a new one.', 400);
        const token = await newClientToken(id);
        if (!token) throw new ApiRefusal('refused', 'That link does not work. Ask for a new one.', 400);
        data = { token, expires_in_days: 30 }; break;
      }
      case 'GET /me': { const id = await client(req); const me = await rpc<Record<string, unknown>>('client_me', { p_client: id }); data = { ...me, checks: await rpc('client_checks', { p_client: id }) }; break; }
      case 'GET /home': { const id = await client(req); const h = await rpc<Record<string, unknown>>('client_home', { p_client: id }); data = { projects: h.projects, invoices: h.invoices, proposals: ((h.proposals as unknown[]) ?? []).length }; break; }
      case 'GET /updates': { const id = await client(req); data = { updates: (await rpc<{ updates: unknown[] }>('client_home', { p_client: id })).updates }; break; }
      case 'GET /notifications': { const id = await client(req); data = await rpc('client_notify_get', { p_client: id }); break; }
      case 'POST /notifications': {
        const id = await client(req);
        const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[a-z]{3,20}$/.test(x)).join(',') : '');
        const hr = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 23 ? v : null);
        data = await rpc('client_notify_set', { p_client: id, p: { email_topics: list(body.email), push_topics: list(body.push), frequency: str(body.frequency, 10) || 'instant', quiet_from: hr(body.quiet_from), quiet_to: hr(body.quiet_to) } }); break;
      }
      case 'POST /terms/ack': { const id = await client(req); await rpc('client_post', { p_client: id, p: { kind: 'terms' } }); data = {}; break; }
      case 'POST /message': {
        const id = await client(req); const pid = str(body.project_id, 36);
        if (!UUID.test(pid)) throw new ApiRefusal('bad_request', 'Choose a project.', 400);
        await rpc('client_post', { p_client: id, p: { kind: 'message', project_id: pid, body: str(body.body, 4000) } }); data = {}; break;
      }
      case 'POST /push': {
        const id = await client(req); const pl = str(body.platform, 10);
        if (pl !== 'ios' && pl !== 'android') throw new ApiRefusal('bad_request', 'Unknown platform.', 400);
        await rpc('client_native_push_put', { p_client: id, p_token: str(body.token, 400), p_platform: pl }); data = {}; break;
      }
      case 'POST /push/remove': { const id = await client(req); await rpc('client_native_push_remove', { p_client: id, p_token: str(body.token, 400) || null }); data = {}; break; }
      case 'GET /live-map': data = await liveMapForApp(req); break;
      case 'POST /glance/phone': data = await glancePhone(req, body); break;
      case 'POST /glance/card': data = await glanceCard(req, body); break;
      case 'POST /auth/sign-out': {
        // the token's session ends in the database, so a copy of it stops working too
        const m = /^Bearer ([\x21-\x7e]{40,400})$/.exec(req.headers.get('authorization') ?? '');
        if (!m || !(await endClientToken(m[1]))) throw new ApiRefusal('auth', 'Sign in again.', 401);
        data = {}; break;
      }
      // the Almash login for clients (src/server/almash-login.ts)
      case 'POST /auth/almash/start': data = appStart(); break;
      case 'POST /auth/almash/exchange': data = await appExchange(body); break;
      // staff sign-in through the hub (two-step), see mobile-views/staff-signin.ts
      case 'POST /auth/staff/start': data = staffStart(); break;
      case 'POST /auth/staff/exchange': data = await staffExchange(body); break;
      case 'POST /auth/staff/sign-out': data = await staffSignOut(req); break;
      default: throw new ApiRefusal('not_found', 'That does not exist.', 404);
    }
    }
    return { status: 200, body: { ok: true, data } };
  } catch (e) {
    const [status, code, error] = e instanceof ApiRefusal ? [e.status, e.code, e.message] as const : [422, 'refused', e instanceof DbError ? e.message : 'That did not work. Try again.'] as const;
    // a page that cannot open answers a page too (the kit's ViewScreen draws `doc`), so nobody is left at a dead end
    const doc = req.method === 'GET' && path[0] === 'v' && (e instanceof ApiRefusal || e instanceof DbError) ? errorDoc(code, error, `/${path.slice(1).join('/')}`) : null;
    return { status, body: { ok: false, code, error, ...(doc ? { doc } : {}) } };
  }
}
