import 'server-only';
import type { CheckReply } from '@almash/kit/sso';
import { env } from '@/lib/env';
import type { Ctx } from './index';
import { hubStanding, openToken, roleOf } from './staff-token';
import { clearSharedReads } from '@almash/kit/db';

// The staff member behind a mobile staff token (REQ-094). Checked on every call, like currentStaff on the web: the
// token's signature and expiry, the database (session_ok: a revoked session or a suspended member ends access at once),
// and the hub every five minutes (inactive ends the session; while the hub is silent the token works for 30 minutes
// after the last good check, then stops). The token itself never changes, so the last good check is kept per session in
// this process; a restart only means the hub is asked again.
const lastCheck = new Map<string, { at: number; role: string }>();

async function hubCheck(sid: string): Promise<CheckReply | null> {
  try { const { hubPost } = await import('../hub'); return await hubPost<CheckReply>('/internal/v1/sso/check', { sid }); } catch { return null; }
}

/** The staff member behind a mobile staff token, or null. */
export async function mobileStaff(req: Request): Promise<Ctx['staff'] | null> {
  const m = /^Bearer ([\x21-\x7e]{40,600})$/.exec(req.headers.get('authorization') ?? '');
  const t = m ? openToken(m[1], env.sessionSecret) : null;
  if (!t) return null;
  const { rpc } = await import('@/lib/db/repo');
  const now = await rpc<{ extra: string | null } | null>('staff_session', { p_sid: t.s, p_staff: t.i });
  if (!now) return null;
  const nowS = Math.floor(Date.now() / 1000);
  const seen = lastCheck.get(t.s);
  let role = seen?.role ?? t.r;
  const last = Math.max(t.ca, seen?.at ?? 0);
  const st = hubStanding(last);
  if (st !== 'ok') {
    const reply = await hubCheck(t.s);
    if (reply) {
      if (!reply.active || (reply.role !== undefined && !roleOf(reply.role))) {
        lastCheck.delete(t.s);
        await rpc('session_revoke', { p_sid: t.s, p_reason: 'hub_inactive' }).catch(() => null);
        return null;
      }
      if (reply.role !== undefined) role = roleOf(reply.role)!;
      lastCheck.set(t.s, { at: nowS, role });
      if (lastCheck.size > 5000) for (const [k, v] of lastCheck) if (nowS - v.at > 13 * 3600) lastCheck.delete(k);
    } else if (st === 'ended') return null;
  }
  return { id: t.i, role: now.extra ?? role, sid: t.s };   // a second role the person switched to (0164)
}

/** Staff reads and writes for a mobile view: the same app.door the website uses, for the staff member behind the token.
 *  The mobile sign-in only ever issues a token after the hub's two-step check, so the level is always aal2. */
export async function mobileDoor<T = Record<string, unknown>>(s: NonNullable<Ctx['staff']>, call: 'staff_read' | 'staff_do' | 'admin_read' | 'admin_do', name: string, params: Record<string, unknown> = {}): Promise<T> {
  const { rpc } = await import('@/lib/db/repo');
  const r = await rpc<T>('door', { p_staff: s.id, p_aal: 'aal2', p_call: call, p_name: name, p: params });
  if (call.endsWith('_do')) clearSharedReads();
  return r;
}
