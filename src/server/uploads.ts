import 'server-only';
import { storeOnce, type Rpc } from '@almash/kit/uploads/server';
import { rpc } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';

/** The database behind the kit's upload receipts. */
export const uploadRpc: Rpc = <T,>(fn: string, args: Record<string, unknown>) => rpc<T>(fn as RpcName, args);
export type No = { ok: false; message: string; status?: number };
class Stop extends Error { constructor(readonly answer: No) { super('refused'); } }

/** Runs a save once for the key the device sent with it (kit uploads): a retry after a lost answer gets the first answer back.
 *  A refusal stores nothing, so the same key may try again. `owner` is the signed-in person, never something the request says. */
export async function once<T extends { ok: true }>(owner: string, place: string, key: string | null, store: () => Promise<T | No>): Promise<T | No> {
  try {
    const r = await storeOnce(uploadRpc, { owner, place, key }, async () => { const a = await store(); if (!a.ok) throw new Stop(a); return a as T & Record<string, unknown>; });
    return r.ok ? r.answer : { ok: false, status: 503, message: 'This is still being saved. Try again in a moment.' };
  } catch (e) { if (e instanceof Stop) return e.answer; throw e; }
}
