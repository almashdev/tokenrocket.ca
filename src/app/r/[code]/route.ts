import { NextResponse } from 'next/server';
import { env } from '@/lib/env';

// A referral link (tokenrocket.ca/r/CODE): remember the code for 30 days in a first-party cookie, then show the home page.
// The enquiry form reads the cookie; the database keeps the code only when it is a live partner's.
export const dynamic = 'force-dynamic';
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }): Promise<Response> {
  const code = (await params).code.toUpperCase();
  const res = NextResponse.redirect(new URL('/', env.appUrl), 302);
  if (/^[A-Z0-9]{6,12}$/.test(code)) res.cookies.set('tr_ref', code, { maxAge: 30 * 24 * 3600, path: '/', sameSite: 'lax', secure: env.isProd, httpOnly: true });
  res.headers.set('x-robots-tag', 'noindex');
  return res;
}
