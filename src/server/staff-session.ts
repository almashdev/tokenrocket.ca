import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { CHECK_EVERY_S, HUB_GRACE_S, cookieName, open, type StaffSession } from '@almash/kit/sso';
import { clearSharedReads } from '@almash/kit/db';
import { SLUG } from '@/lib/schema-marker';
import { env } from '@/lib/env';
import { rpc, DbError } from '@/lib/db/repo';

export const STAFF_COOKIE = cookieName(SLUG);
export const ROLE_FROM_HUB: Record<string, string> = { admin: 'admin', sales: 'sales', service: 'delivery', finance: 'finance' };
export const LOCAL_FN = 'break_glass';

export interface Staff { id: string; role: string; sid: string; aal: 'aal2'; local: boolean; session: StaffSession }

/** The signed-in staff member, or null. Checked on every request: the cookie's signature and expiry, the hub check's
 *  age (five minutes plus a thirty minute grace when the hub is silent), revoked sessions and suspended members. */
export const currentStaff = cache(async (): Promise<Staff | null> => {
  const secret = env.sessionSecret;
  if (!secret) return null;
  const s = await open((await cookies()).get(STAFF_COOKIE)?.value, secret);
  if (!s || s.aal !== 'aal2') return null;
  const local = s.functions.includes(LOCAL_FN);
  const nowS = Math.floor(Date.now() / 1000);
  if (!local && nowS - s.checked_at > CHECK_EVERY_S + HUB_GRACE_S) return null;
  const now = await rpc<{ extra: string | null } | null>('staff_session', { p_sid: s.sid, p_staff: s.staff_id });
  if (!now) return null;
  // a second role the person switched to (0164) wins over the role of the sign-in
  return { id: s.staff_id, role: now.extra ?? s.role, sid: s.sid, aal: 'aal2', local, session: s };
});

export async function requireStaff(admin = false): Promise<Staff> {
  const s = await currentStaff();
  if (!s) redirect('/sign-in');
  if (admin && s.role !== 'admin') redirect('/staff');
  return s;
}

/** Staff reads and writes: app.door decides. A refusal comes back as plain words. */
export async function door<T = Record<string, unknown>>(call: 'staff_read' | 'staff_do' | 'admin_read' | 'admin_do', name: string, params: Record<string, unknown> = {}): Promise<T> {
  const s = await requireStaff(call === 'admin_read');   // a page and its layout run together: send others away before the read refuses and counts as a crash
  // a page this role may not open is the page that says so, not a crash of ours
  const r = await rpc<T>('door', { p_staff: s.id, p_aal: s.aal, p_call: call, p_name: name, p: params }).catch((e: unknown) => { if (call === 'staff_read' && e instanceof DbError && e.code === '42501') notFound(); throw e; });
  if (call.endsWith('_do')) clearSharedReads();   // what a save changed is read again by the next visitor
  return r;
}
/** One record of a page. A link to a record that is gone, or was mistyped, is a page that does not exist: not a crash of ours. */
export async function doorRecord<T>(name: string, key: string, id: string): Promise<T> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const r = await door<T | null>('staff_read', name, { [key]: id }).catch((e: unknown) => { if (e instanceof DbError && e.message.endsWith('was not found.')) return null; throw e; });
  return r ?? notFound();
}
export async function doorAction(call: 'staff_do' | 'admin_do', name: string, params: Record<string, unknown>): Promise<{ ok: true; note?: string } | { ok: false; message: string }> {
  try { const r = await door<{ note?: string } | null>(call, name, params); return { ok: true, note: r?.note }; }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again.' }; }
}
