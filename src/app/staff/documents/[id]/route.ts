import { rpc } from '@/lib/db/repo';
import { serveDocument } from '@/server/files';
import { currentStaff } from '@/server/staff-session';

export const dynamic = 'force-dynamic';
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const s = await currentStaff();
  if (!s || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  return serveDocument(await rpc('staff_document', { p_staff: s.id, p_document: id }));
}
