import { rpc } from '@/lib/db/repo';
import { serveProjectFile } from '@/server/files';
import { fileStaff } from '@/server/mobile-views/staff-files';

// A client's file for the seller and the delivery lead of that project and an Admin: the web session, or the app's 5-minute signed link. The database decides.
export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const s = await fileStaff(req);
  if (!s || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  return serveProjectFile(await rpc('staff_file', { p_staff: s.id, p_file: id }));
}
