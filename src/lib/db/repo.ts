import 'server-only';
import postgres from 'postgres';
import { DbError, callSql, friendlyDbError, jsonb } from '@almash/kit/db';
import { env } from '../env';
import { storable } from './clean';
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

/** One call of a function that returns one value. A function that returns a table needs rpcRows. */
export async function rpc<T = unknown, F extends RpcName = RpcName>(fn: F, args: RpcArgs<F> = {}): Promise<T> {
  return ((await call(fn, args, false))[0] as { r: T } | undefined)?.r as T;
}

/** One call of a function that returns a table: every row, one object each. */
export async function rpcRows<T = unknown, F extends RpcName = RpcName>(fn: F, args: RpcArgs<F> = {}): Promise<T[]> {
  return [...(await call(fn, args, true))] as T[];
}

async function call<F extends RpcName>(fn: F, args: RpcArgs<F>, rows: boolean): Promise<readonly unknown[]> {
  // every list this app passes is a jsonb argument (kit 0.1.2: objects go as JSON text, a list is wrapped in jsonb())
  const { text, params } = callSql('app', fn, Object.fromEntries(Object.entries(args).map(([k, v]) => [k, Array.isArray(v) ? jsonb(storable(v)) : storable(v)])));
  try {
    return await client().unsafe(rows ? text.replace(/^select (.*) as r$/s, 'select * from $1') : text, params as never[]);
  } catch (e) {
    const f = friendlyDbError(e as { message?: unknown; code?: unknown }, { fn });
    if (f === e) throw new DbError(String((e as Error).message ?? e), String((e as { code?: unknown }).code ?? ''));
    throw new DbError((f as Error).message, 'friendly');
  }
}
export { DbError };
