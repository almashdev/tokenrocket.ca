import 'server-only';
import { signRequest } from '@almash/kit/internal';
import { HubKeys } from '@almash/kit/sso';
import { env } from '@/lib/env';

let keys: HubKeys | undefined;
/** The hub's public keys, fetched only from the fixed internal address. */
export function hubKeys(): HubKeys {
  const url = env.hubInternalUrl;
  if (!url) throw new Error('HUB_INTERNAL_URL is not set');
  keys ??= new HubKeys(url);
  return keys;
}
/** A signed server-to-server call to the hub on the private network. Throws when the hub cannot be reached. */
export async function hubPost<T = unknown>(path: string, body: unknown): Promise<T> {
  const base = env.hubInternalUrl, key = env.hubKey;
  if (!base || !key) throw new Error('hub not configured');
  const raw = JSON.stringify(body);
  const r = await fetch(base.replace(/\/$/, '') + path, { method: 'POST', body: raw, signal: AbortSignal.timeout(4000), cache: 'no-store',
    headers: { 'content-type': 'application/json', ...signRequest({ keyId: key.id, secret: key.secret, method: 'POST', pathAndQuery: path, body: raw }) } });
  if (!r.ok) throw new Error(`hub ${r.status}`);
  return (await r.json()) as T;
}
