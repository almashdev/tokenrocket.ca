import { env } from '@/lib/env';
import { rpc } from '@/lib/db/repo';
import { fileClient } from '@/server/mobile-views/account-files';
import { projectPass, walletReady } from '@/server/wallet';
import { STATUS } from '@/features/account/ui';

// The project as an Apple Wallet pass, for the client who owns it. 404 until the Apple certificate is set up.
export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const c = await fileClient(req, 'wallet', id);
  if (!c || !walletReady() || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  const p = await rpc<{ number: string; project_name: string; status: string; starts_on: string | null } | null>('client_project', { p_client: c, p_project: id });
  if (!p) return new Response('Not found', { status: 404 });
  const pass = await projectPass(p, STATUS[p.status] ?? p.status, `${env.appUrl}/account/projects/${id}`);
  return new Response(Buffer.from(pass), { headers: { 'content-type': 'application/vnd.apple.pkpass', 'content-disposition': `attachment; filename="${p.number}.pkpass"`, 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } });
}
