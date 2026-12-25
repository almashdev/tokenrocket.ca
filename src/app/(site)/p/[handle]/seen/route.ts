import { pageRefCookie } from '@almash/kit/personal-page/model';
import { publicPage } from '@/server/personal-page';

// The page in the visitor's browser says it was opened (features/personal-page/Seen.tsx): a later form then goes to the same person
// (src/server/capture.ts). Only a live page sets the cookie, so a wrong or old address never takes the place of a good one.
export async function POST(_: Request, { params }: { params: Promise<{ handle: string }> }): Promise<Response> {
  const page = await publicPage((await params).handle);
  return new Response(null, { status: page ? 204 : 404, headers: { 'cache-control': 'no-store', ...(page ? { 'set-cookie': pageRefCookie(page.handle) } : {}) } });
}
