import { isSnsUrl, sesEvents, verifySns } from '@almash/kit/email';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';

// Bounces and complaints from SES through SNS. The signature is verified on the raw body first; fails closed.
export const dynamic = 'force-dynamic';
const MAX_AGE_MS = 3600_000;
export async function POST(req: Request): Promise<Response> {
  const raw = await req.text();
  const topic = env.snsTopicArn;
  if (!topic) return new Response('not configured', { status: 503 });
  const v = await verifySns(raw, { topicArn: topic });
  if (!v.ok) return new Response('invalid signature', { status: 400 });
  const m = v.message;
  // a genuine notice recorded and sent again later is refused: SNS signs its Timestamp, so the age cannot be faked
  const at = Date.parse(m.Timestamp);
  if (!Number.isFinite(at) || Math.abs(Date.now() - at) > MAX_AGE_MS) return new Response('too old', { status: 400 });
  if (m.Type === 'SubscriptionConfirmation' && isSnsUrl(m.SubscribeURL)) {
    await fetch(m.SubscribeURL, { signal: AbortSignal.timeout(5000) }).catch(() => null);
    return new Response('ok');
  }
  if (m.Type === 'Notification' && typeof m.Message === 'string') {
    for (const e of sesEvents(m.Message)) await rpc('email_suppress', { p_address: e.email, p_reason: e.kind });
  }
  return new Response('ok');
}
