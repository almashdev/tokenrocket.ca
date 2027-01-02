'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DbError, rpc } from '@/lib/db/repo';
import { rateKey } from '../request';
import { viewing } from '../view-as';

/** The answer to our question about an enquiry, from the emailed link. The database checks the link and rate limits. */
export async function answerRequest(f: FormData): Promise<void> {
  if (await viewing()) redirect('/account/viewing');
  const token = String(f.get('t') ?? '');
  if (!/^[0-9a-f]{64}$/.test(token)) redirect('/my-request/none');
  try { await rpc('my_request_answer', { p_token: token, p_body: String(f.get('body') ?? '').slice(0, 1901), p_rate_key: await rateKey(await headers()) }); }
  catch (e) { redirect(`/my-request/${token}?error=${encodeURIComponent(e instanceof DbError ? e.message : 'That did not work. Try again in a moment.')}`); }
  redirect(`/my-request/${token}?done=1`);
}
