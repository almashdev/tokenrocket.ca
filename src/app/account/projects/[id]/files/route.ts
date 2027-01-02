import { uploadKey } from '@almash/kit/uploads/server';
import { FILE_MAX } from '@/features/projects/files';
import { currentClient } from '@/server/client-session';
import { saveProjectFile } from '@/server/project-files';
import { json } from '@/server/request';
import { VIEW_ONLY, viewing } from '@/server/view-as';

// One file the client sends from their project page, in the background (kit uploads).
export const dynamic = 'force-dynamic';
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (await viewing()) return json({ ok: false, message: VIEW_ONLY }, 403);
  const c = await currentClient();
  if (!c) return json({ ok: false, message: 'Sign in again, then press Retry.' }, 401);
  if (Number(req.headers.get('content-length') ?? 0) > FILE_MAX + 100_000) return json({ ok: false, message: 'The file is over 20 MB. Choose a smaller one.' }, 413);
  const form = await req.formData().catch(() => null);
  const r = await saveProjectFile(c.id, (await ctx.params).id, form?.get('file'), uploadKey(req.headers));
  return r.ok ? json({ ok: true }) : json({ ok: false, message: r.message }, r.status ?? 422);
}
