import { rpc } from '@/lib/db/repo';
import { rateKey } from '@/server/request';

export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  try {
    const raw = await req.text();
    if (raw.length <= 2000) {
      const b = JSON.parse(raw) as { path?: unknown; message?: unknown };
      if (typeof b.message === 'string' && typeof b.path === 'string') await rpc('client_error_add', { p_path: b.path, p_message: b.message, p_rate_key: await rateKey(req.headers) });
    }
  } catch { /* nothing to tell the browser */ }
  return new Response(null, { status: 204 });
}
