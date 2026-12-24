import { DOMAIN } from '@/lib/guest-host';
import { rpc } from '@/lib/db/repo';

// The web server's question before it asks for a certificate (Caddy on_demand_tls ask, ?domain=): only a proven own domain
// of a live personal page gets one, so nobody can make the server ask for certificates of other names.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const host = (new URL(req.url).searchParams.get('domain') ?? '').toLowerCase();
  const ok = DOMAIN.test(host) && await rpc<boolean>('page_host_allowed', { p_host: host }).catch(() => false);
  return new Response(ok ? 'ok' : 'no', { status: ok ? 200 : 404, headers: { 'cache-control': 'no-store' } });
}
