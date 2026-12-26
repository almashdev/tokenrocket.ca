import { pageField } from '@almash/kit/track';
import { clientErrorKind, withPart } from '@almash/kit/client-error';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { rateKey } from '@/server/request';

export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  try {
    const raw = await req.text();
    if (raw.length <= 8192) {   // the phone app sends a 4,000 character stack; only the part of the site it names is kept
      const b = JSON.parse(raw) as { path?: unknown; message?: unknown; stack?: unknown };
      if (typeof b.message === 'string' && typeof b.path === 'string') {
        const stack = typeof b.stack === 'string' ? b.stack : null;
        const key = await rateKey(req.headers);
        await rpc('client_error_add', { p_path: pageField(b.path), p_message: b.message, p_rate_key: key });
        // a real crash of the site's own code (kit clientErrorKind) adds to the open To do of its error (0043); at most 5
        // an hour from one address, so nobody can fill the site errors (300 an hour for the whole site) or make To dos
        if (clientErrorKind({ message: b.message, stack, origin: env.appUrl }) === 'crash' && await rpc<boolean>('rate_check', { p_key: `site-crash:${key}`, p_max: 5, p_window: '1 hour' })) await rpc('site_error_log', { p: { kind: 'crash', path: pageField(b.path), message: withPart(b.message.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]').slice(0, 300), stack, env.appUrl) } });
      }
    }
  } catch { /* nothing to tell the browser */ }
  return new Response(null, { status: 204 });
}
