import { env } from '@/lib/env';
import { savePagePhoto } from '@/server/personal-page';
import { currentStaff } from '@/server/staff-session';

// The photo form on My page: a file (a server action takes 1 MB at most), or `remove`. Answers by going back to the page.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s) return new Response('Not found', { status: 404 });
  const form = await req.formData().catch(() => null);
  const out = await savePagePhoto(s.id, form?.get('remove') ? null : form?.get('file'));
  const to = new URL('/staff/my-page', env.appUrl);
  to.searchParams.set(out.ok ? 'done' : 'error', out.ok ? '1' : out.message);
  return Response.redirect(to, 303);
}
