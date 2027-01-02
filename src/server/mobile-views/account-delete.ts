import 'server-only';
import { rpc } from '@/lib/db/repo';
import { freshSite } from '@/lib/site';
import { linkTokenHash, newLinkToken } from '@/lib/link-token';
import { readClient, type Reader } from '../client-session';
import { kickEmail } from '../email-pipeline';
import type { DeleteState } from './account-build';

// Delete my account (REQ-094, Apple rule 5.1.1(v)): the one server path for the app and the website's profile page. The
// rules are in the database (migration 0059: client_delete_begin, client_delete_finish); this only makes the emailed link
// and sends the email at once.
export const deleteState = (c: Reader): Promise<DeleteState> => readClient<DeleteState>(c, 'delete_state');

/** Step 1: the signed-in client typed DELETE. Emails the one-time link. */
export async function deleteBegin(client: string, typed: string): Promise<void> {
  const token = newLinkToken();
  await rpc('client_delete_begin', { p_client: client, p_typed: typed.slice(0, 20), p_token: token, p_token_sha256: await linkTokenHash(token) });
  await kickEmail();
}

/** Step 2: the emailed link's button. Deletes the account, ends every session and phone, emails the confirmation. */
export async function deleteFinish(token: string): Promise<void> {
  // an unknown or made-up link finds no row: the database answers with its plain refusal
  await rpc('client_delete_finish', { p_token_sha256: await linkTokenHash(token.slice(0, 80)) });
  freshSite();   // a case study that named them leaves the public pages at once
  await kickEmail();
}
