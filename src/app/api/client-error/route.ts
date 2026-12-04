import { clientErrorKind } from '@almash/kit/client-error';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { rateKey } from '@/server/request';

export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  try {
    const raw = await req.text();
    if (raw.length <= 2000) {
      const b = JSON.parse(raw) as { path?: unknown; message?: unknown };
      if (typeof b.message === 'string' && typeof b.path === 'string') {
        await rpc('client_error_add', { p_path: b.path, p_message: b.message, p_rate_key: await rateKey(req.headers) });
        // a real crash of the site's own code (kit clientErrorKind) adds to the open To do of its error (0043)
        if (clientErrorKind({ message: b.message, origin: env.appUrl }) === 'crash') await rpc('site_error_log', { p: { kind: 'crash', path: b.path.split('?')[0], message: b.message.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]').slice(0, 300) } });
      }
    }
  } catch { /* nothing to tell the browser */ }
  return new Response(null, { status: 204 });
}
