import { visitorAction } from '@almash/kit/chat';
import { visitorDeps } from '@/server/chat';
import { json } from '@/server/request';

// The visitor's live chat: open, poll, typing, send, contact, person. The database rate-limits each visitor; the answer is
// always JSON and never an error page.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'bad' }, 400);
  return json(await visitorAction(visitorDeps, body as Record<string, unknown>));
}
