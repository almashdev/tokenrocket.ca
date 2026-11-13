import { beginSignIn } from '@almash/kit/sso';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';

export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const f = beginSignIn({ slug: SLUG, hubPublicUrl: env.hubPublicUrl, next: new URL(req.url).searchParams.get('next') });
  return new Response(null, { status: 302, headers: { location: f.url, 'set-cookie': f.cookie, 'cache-control': 'no-store' } });
}
