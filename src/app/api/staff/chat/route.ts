import { staffAction } from '@almash/kit/chat';
import { staffDb } from '@/server/chat';
import { currentStaff } from '@/server/staff-session';
import { json } from '@/server/request';

// The staff chat inbox: inbox, counts, thread, reply, take, release, note, typing, close, reopen. Staff only; the door checks the role.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s) return json({ ok: false, error: 'Sign in again.' }, 401);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'bad' }, 400);
  return json(await staffAction(staffDb, s.id, body as Record<string, unknown>));
}
