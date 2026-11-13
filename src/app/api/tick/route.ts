import { bearer, safeEqual } from '@almash/kit/auth';
import { env } from '@/lib/env';
import { runTick } from '@/server/jobs/tick';
import { json } from '@/server/request';

// Called every minute by the server's scheduler with the shared secret. Fails closed without one.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const secret = env.tickSecret, got = bearer(req.headers.get('authorization'));
  if (!secret || !got || !safeEqual(got, secret)) return json({ error: 'unauthorized' }, 401);
  const only = new URL(req.url).searchParams.get('job');
  const results = await runTick(new Date(), only && /^[a-z_]{2,40}$/.test(only) ? only : null);
  return json({ ok: results.every((r) => r.ok), jobs: results }, 200);
}
