import 'server-only';
import postgres from 'postgres';
import { DbError, friendlyDbError } from '@almash/kit/db';
import { env } from '../env';
import { callSql } from './call';
import type { RpcArgs, RpcName } from './types';

// The one module that talks to the database driver. Everything else calls rpc(): one SQL function in the app schema,
// by name, with named arguments. The server's database role is a member of service_role, which may call only the
// pinned list (db/tests/02_security.sql); staff reads and writes go through app.door. Raw database errors never
// reach a screen: the database's own refusals pass through, anything else becomes a plain sentence with a reference.
let pg: postgres.Sql | undefined;
function client(): postgres.Sql {
  if (pg) return pg;
  const url = env.databaseUrl;
  if (!url) throw new DbError('DATABASE_URL is not set.');
  pg = postgres(url, { max: 8, idle_timeout: 20, connect_timeout: 10, prepare: false, onnotice: () => {} });
  return pg;
}

export async function rpc<T = unknown, F extends RpcName = RpcName>(fn: F, args: RpcArgs<F> = {}): Promise<T> {
  const { text, params } = callSql('app', fn, args);
  try {
    const rows = await client().unsafe(text, params as never[]);
    return (rows[0] as { r: T } | undefined)?.r as T;
  } catch (e) {
    const f = friendlyDbError(e as { message?: unknown; code?: unknown }, { fn });
    if (f === e) throw new DbError(String((e as Error).message ?? e), String((e as { code?: unknown }).code ?? ''));
    throw new DbError((f as Error).message, 'friendly');
  }
}
export { DbError };
