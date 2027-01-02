import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { currentView, viewing, type Viewer } from './view-as';

// Client accounts (R2). A client proves the email address with a one-time link (or by accepting their proposal from
// its emailed link); the database then opens a session (app.client_session) and this app keeps a signed cookie for 30
// days (HttpOnly, SameSite=Lax) that holds only the session id. Every request asks the database whether the session is
// still live, so signing out (on the web or in the app) or closing the account ends access at once, everywhere that
// token was copied to.
export const CLIENT_COOKIE = 'tr_client';
const DAYS = 30;
const mac = (payload: string) => createHmac('sha256', env.sessionSecret ?? '').update(`client|${payload}`).digest('base64url');

/** The signed token for a session id (cookie and the app's bearer token alike). */
export function sealClient(sessionId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ s: sessionId, x: Math.floor(now / 1000) + DAYS * 86400 })).toString('base64url');
  return `${payload}.${mac(payload)}`;
}
/** The session id a signed token names, or null (bad signature, past its time, or the old client-id form). */
export function openClient(value: string | undefined, now = Date.now()): string | null {
  if (!value || !env.sessionSecret) return null;
  const [payload, sig] = value.split('.');
  if (!payload || !sig) return null;
  const a = Buffer.from(mac(payload)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { s?: unknown; x?: unknown };
    return typeof p.s === 'string' && /^[0-9a-f-]{36}$/.test(p.s) && typeof p.x === 'number' && p.x * 1000 > now ? p.s : null;
  } catch { return null; }
}
/** The client a token's session belongs to while the session is live, or null. */
export async function clientOfToken(value: string | undefined): Promise<string | null> {
  const sid = openClient(value);
  return sid ? rpc<string | null>('client_session_client', { p_sid: sid }) : null;
}
/** A new session for a client who just proved the address; its signed token. Null when the account is closed. */
export async function newClientToken(clientId: string): Promise<string | null> {
  const sid = await rpc<string | null>('client_session_start', { p_client: clientId });
  return sid ? sealClient(sid) : null;
}
/** End the session a token names (sign-out). True when the database ended it. */
export async function endClientToken(value: string | undefined): Promise<boolean> {
  const sid = openClient(value);
  return sid ? (await rpc<boolean | null>('client_session_end', { p_sid: sid })) === true : false;
}

export interface Client { id: string; name: string; email: string; company: string | null; country: string | null; phone: string | null; second_name: string | null; second_email: string | null; terms_ok: boolean; terms_version: string; delete_asked_at: string | null
  /** Set while an Admin views this account (src/server/view-as.ts): `id` is then the id of the view, which no write accepts. */
  view?: Viewer }
export const currentClient = cache(async (): Promise<Client | null> => {
  const v = await currentView();
  if (v) return v.live && v.kind === 'client' ? { ...(await readClient<Client>({ id: v.view, view: v }, 'me')), view: v } : null;
  const id = await clientOfToken((await cookies()).get(CLIENT_COOKIE)?.value);
  return id ? rpc<Client | null>('client_me', { p_client: id }) : null;
});
export async function requireClient(next = '/account'): Promise<Client> {
  const c = await currentClient();
  if (!c && await currentView()) redirect('/account/viewing');
  if (!c) redirect(`/account/sign-in?next=${encodeURIComponent(next)}`);
  return c;
}

/** Who a page or a file is for: a client by their own id, or an Admin who views the account. */
export interface Reader { id: string; view?: Viewer }
const READS = { me: 'client_me', home: 'client_home', checks: 'client_checks', project: 'client_project', reports: 'client_reports', notify: 'client_notify_get', delete_state: 'client_delete_state', statement: 'client_statement',
  document: 'client_document', file: 'client_file', invoice: 'invoice_doc', referral: 'client_referral' } as const;
const ID: Record<string, string> = { project: 'p_project', reports: 'p_project', document: 'p_document', file: 'p_file', invoice: 'p_invoice' };
/** Every read of the client's account goes through here: as the client, or, while an Admin views it, through the one read-only function of the view. */
export function readClient<T>(c: Reader, what: keyof typeof READS, id?: string): Promise<T> {
  if (c.view) return rpc<T>('view_as_read', { p_view: c.view.view, p_staff: c.view.staff, p_name: what, p: id ? { id } : {} });
  return rpc<T>(READS[what], { p_client: c.id, ...(ID[what] ? { [ID[what]]: id } : {}), ...(what === 'invoice' ? { p_staff: null } : {}) });
}
export async function startClientSession(id: string): Promise<boolean> {
  if (await viewing()) return false;   // an Admin who views an account never gets a session of it (0163)
  const token = await newClientToken(id);
  if (!token) return false;
  (await cookies()).set(CLIENT_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: env.appUrl.startsWith('https://'), path: '/', maxAge: DAYS * 86400 });
  return true;
}
/** Every device of this client: each session ends in the database, so no copy of a token works any more. */
export async function endAllClientSessions(clientId: string): Promise<void> {
  await rpc('client_session_end_all', { p_client: clientId });
  (await cookies()).delete(CLIENT_COOKIE);
}
/** Sign-out: the session ends in the database first, then the cookie goes. */
export async function endClientSession(): Promise<void> {
  const jar = await cookies();
  await endClientToken(jar.get(CLIENT_COOKIE)?.value).catch(() => false);
  jar.delete(CLIENT_COOKIE);
}
