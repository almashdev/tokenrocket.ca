import 'server-only';
import type { Ctx } from './index';

/** The staff member behind a mobile staff token, or null. Implemented by the staff sign-in slice. */
export async function mobileStaff(_req: Request): Promise<Ctx['staff'] | null> { return null; }

/** Staff reads and writes for a mobile view: the same app.door the website uses, for the staff member behind the token.
 *  The mobile sign-in only ever issues a token after the hub's two-step check, so the level is always aal2. */
export async function mobileDoor<T = Record<string, unknown>>(s: NonNullable<Ctx['staff']>, call: 'staff_read' | 'staff_do' | 'admin_read' | 'admin_do', name: string, params: Record<string, unknown> = {}): Promise<T> {
  const { rpc } = await import('@/lib/db/repo');
  return rpc<T>('door', { p_staff: s.id, p_aal: 'aal2', p_call: call, p_name: name, p: params });
}
