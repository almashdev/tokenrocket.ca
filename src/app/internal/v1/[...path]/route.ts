import { internalHandler } from '@/server/internal';
import { SCHEMA_MARKER } from '@/lib/schema-marker';

export const dynamic = 'force-dynamic';
async function handle(req: Request): Promise<Response> {
  try { return await internalHandler()(req); }
  catch { return new Response(JSON.stringify({ error: { code: 'unavailable', message: 'The service could not answer now.' } }), { status: 503, headers: { 'content-type': 'application/json', 'x-almash-contract': 'v1', 'x-almash-schema': SCHEMA_MARKER } }); }
}
export const GET = handle;
export const POST = handle;
