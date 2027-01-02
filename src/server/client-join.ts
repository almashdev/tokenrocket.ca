import 'server-only';
import { rpc } from '@/lib/db/repo';
import { linkTokenHash, newLinkToken } from '@/lib/link-token';
import { kickEmail } from './email-pipeline';

/** Joins two accounts (0165), for the website and the app: the confirm link of the second address is made here, and both emails go out at once. */
export async function joinAccounts(send: (p: Record<string, unknown>) => Promise<unknown>, v: { keep: string; drop: string; seen: string; sure: boolean }): Promise<void> {
  const token = newLinkToken();
  await send({ keep: v.keep, drop: v.drop, seen: v.seen, sure: v.sure ? 'true' : '', token, token_sha256: await linkTokenHash(token) });
  await kickEmail();
}
/** The emailed link's button: from now on the address signs in to the kept account. */
export const confirmJoin = async (token: string): Promise<void> => { await rpc('client_join_confirm', { p_token_sha256: await linkTokenHash(token.slice(0, 80)) }); };
