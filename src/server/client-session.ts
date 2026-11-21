import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';

// Client accounts (R2). A client proves the email address with a one-time link (or by accepting their proposal from
// its emailed link); this app then keeps a signed cookie for 30 days (HttpOnly, SameSite=Lax) that holds only the
// client id, and reads the account from the database on every request, so a closed account ends access at once.
export const CLIENT_COOKIE = 'tr_client';
const DAYS = 30;
const mac = (payload: string) => createHmac('sha256', env.sessionSecret ?? '').update(`client|${payload}`).digest('base64url');

export function sealClient(id: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ c: id, x: Math.floor(now / 1000) + DAYS * 86400 })).toString('base64url');
  return `${payload}.${mac(payload)}`;
}
export function openClient(value: string | undefined, now = Date.now()): string | null {
  if (!value || !env.sessionSecret) return null;
  const [payload, sig] = value.split('.');
  if (!payload || !sig) return null;
  const a = Buffer.from(mac(payload)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { c?: unknown; x?: unknown };
    return typeof p.c === 'string' && /^[0-9a-f-]{36}$/.test(p.c) && typeof p.x === 'number' && p.x * 1000 > now ? p.c : null;
  } catch { return null; }
}

export interface Client { id: string; name: string; email: string; company: string | null; country: string | null; phone: string | null; second_name: string | null; second_email: string | null; terms_ok: boolean; terms_version: string; delete_asked_at: string | null }
export const currentClient = cache(async (): Promise<Client | null> => {
  const id = openClient((await cookies()).get(CLIENT_COOKIE)?.value);
  return id ? rpc<Client | null>('client_me', { p_client: id }) : null;
});
export async function requireClient(next = '/account'): Promise<Client> {
  const c = await currentClient();
  if (!c) redirect(`/account/sign-in?next=${encodeURIComponent(next)}`);
  return c;
}
export async function startClientSession(id: string): Promise<void> {
  (await cookies()).set(CLIENT_COOKIE, sealClient(id), { httpOnly: true, sameSite: 'lax', secure: env.appUrl.startsWith('https://'), path: '/', maxAge: DAYS * 86400 });
}
export async function endClientSession(): Promise<void> { (await cookies()).delete(CLIENT_COOKIE); }
