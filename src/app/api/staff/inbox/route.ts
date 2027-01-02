import { inboxAction } from '@almash/kit/inbox';
import { rpc } from '@/lib/db/repo';
import { inboxDeps } from '@/server/inbox';
import { json } from '@/server/request';
import { currentStaff } from '@/server/staff-session';

// The inbox of the staff portal (0155, kit inbox): the signed-in staff member only; the database decides what they see and may do.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s) return json({ ok: false, error: 'Sign in again.' }, 401);
  const raw = await req.text();
  let body: unknown = null;
  try { body = raw.length <= 90_000 ? JSON.parse(raw) : null; } catch { /* refused below */ }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'body' }, 400);
  // not door(): a refusal is an answer here, never a page that does not exist
  const go = <T,>(call: string, name: string, p: Record<string, unknown> = {}) => rpc<T>('door', { p_staff: s.id, p_aal: s.aal, p_call: call, p_name: name, p });
  return json(await inboxAction(await inboxDeps(s.id, go), body as Record<string, unknown>));
}
