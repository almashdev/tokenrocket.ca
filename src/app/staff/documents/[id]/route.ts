import { rpc } from '@/lib/db/repo';
import { serveDocument } from '@/server/files';
import { fileStaff } from '@/server/mobile-views/staff-files';

// A project document for staff: the web session, or the app's 5-minute signed link. The database decides who may read it.

export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const s = await fileStaff(req);
  if (!s || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  return serveDocument(await rpc('staff_document', { p_staff: s.id, p_document: id }));
}
