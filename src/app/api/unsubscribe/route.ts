import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { readUnsubscribe } from '@/server/unsubscribe-token';

// One-click unsubscribe (RFC 8058): the mail app POSTs here; a person who opens the link is sent to the page with a button.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const u = new URL(req.url);
  const email = readUnsubscribe(u.searchParams.get('e'), u.searchParams.get('t'), env.unsubscribeSecret);
  if (!email) return new Response('This unsubscribe link is not valid.', { status: 400 });
  await rpc('unsubscribe', { p_email: email });
  const form = (req.headers.get('content-type') ?? '').includes('form') && !(await req.text().catch(() => '')).includes('List-Unsubscribe=One-Click');
  return form ? Response.redirect(new URL('/unsubscribe?done=1', env.appUrl), 303) : new Response('You are unsubscribed from TokenRocket marketing email.', { status: 200 });
}
export async function GET(req: Request): Promise<Response> {
  const u = new URL(req.url);
  return Response.redirect(new URL(`/unsubscribe?e=${encodeURIComponent(u.searchParams.get('e') ?? '')}&t=${encodeURIComponent(u.searchParams.get('t') ?? '')}`, env.appUrl), 302);
}
