import { rpc } from '@/lib/db/repo';
import { currentClient } from '@/server/client-session';
import { serveDocument } from '@/server/files';

// A document of the client's own project, after the database checks it is theirs.
export const dynamic = 'force-dynamic';
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const c = await currentClient();
  if (!c || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  return serveDocument(await rpc('client_document', { p_client: c.id, p_document: id }));
}
