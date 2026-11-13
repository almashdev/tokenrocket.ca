import { rpc } from '@/lib/db/repo';
import { APP_VERSION, SCHEMA_MARKER, SLUG } from '@/lib/schema-marker';
import { json } from '@/server/request';

// {ok, biz, version, schema, db_schema}. schema < db_schema: the site is older than the database (still serving).
// schema > db_schema or no database: 503, and the deploy stops.
export const dynamic = 'force-dynamic';
export async function GET(): Promise<Response> {
  let db: string | null = null;
  try { db = String((await rpc<{ db_schema: number }>('health')).db_schema).padStart(4, '0'); } catch { db = null; }
  const ok = db !== null && Number(SCHEMA_MARKER) <= Number(db);
  return json({ ok, biz: SLUG, version: APP_VERSION, schema: SCHEMA_MARKER, db_schema: db }, ok ? 200 : 503);
}
