import { readClient } from '@/server/client-session';
import { fileClient } from '@/server/mobile-views/account-files';
import { serveProjectFile } from '@/server/files';

// A file the client put on their own project, after the database checks it is theirs.
export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const c = await fileClient(req, 'file', id);
  if (!c || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  return serveProjectFile(await readClient(c, 'file', id));
}
