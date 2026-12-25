import { visitorAction } from '@almash/kit/chat';
import { visitorDeps } from '@/server/chat';
import { json, rateKey } from '@/server/request';
import { rpc } from '@/lib/db/repo';

// The visitor's live chat: open, poll, typing, send, contact, person. The database limits each visitor, but the browser names
// the visitor, so what writes is limited per connection here as well. The answer is always JSON and never an error page.
const WRITES = new Set<unknown>(['open', 'send', 'contact', 'person']);
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'bad' }, 400);
  if (WRITES.has((body as Record<string, unknown>).action)
    && (await rpc<boolean>('rate_check', { p_key: `chat:${await rateKey(req.headers)}`, p_max: 300, p_window: '1 hour' }).catch(() => false)) === false) return json({ ok: false, error: 'rate' }, 429);
  return json(await visitorAction(visitorDeps, body as Record<string, unknown>));
}
