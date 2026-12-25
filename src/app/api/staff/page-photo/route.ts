import { uploadKey } from '@almash/kit/uploads/server';
import { env } from '@/lib/env';
import { PHOTO_MAX, savePagePhoto, savePagePhotoOnce } from '@/server/personal-page';
import { json } from '@/server/request';
import { currentStaff } from '@/server/staff-session';

// The photo on My page. Sent in the background it carries the key its device made and gets JSON; the Remove form goes back to the page.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff(), key = uploadKey(req.headers);
  if (!s) return key ? json({ ok: false, message: 'Sign in again, then press Retry.' }, 401) : new Response('Not found', { status: 404 });
  if (Number(req.headers.get('content-length') ?? 0) > PHOTO_MAX + 100_000) return json({ ok: false, message: 'The photo is over 5 MB. Choose a smaller one.' }, 413);
  const form = await req.formData().catch(() => null);
  if (key) {
    const r = await savePagePhotoOnce(s.id, form?.get('file'), key);
    return r.ok ? json({ ok: true }) : json({ ok: false, message: r.message }, r.status ?? 422);
  }
  const out = await savePagePhoto(s.id, form?.get('remove') ? null : form?.get('file'));
  const to = new URL('/staff/my-page', env.appUrl);
  to.searchParams.set(out.ok ? 'done' : 'error', out.ok ? '1' : out.message);
  return Response.redirect(to, 303);
}
