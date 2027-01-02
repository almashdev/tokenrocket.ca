'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DbError, rpc } from '@/lib/db/repo';
import { isLinkToken, linkTokenHash } from '@/lib/link-token';
import { rateKey } from '../request';
import { viewing } from '../view-as';

/** A client's review from the emailed link: one rating, a few words, whether to show their name. The database checks the link and rate limits. */
export async function submitReview(f: FormData): Promise<void> {
  if (await viewing()) redirect('/account/viewing');
  const token = String(f.get('t') ?? '');
  const back = `/review/${encodeURIComponent(token)}`;
  if (!isLinkToken(token)) redirect('/review/none');
  try {
    await rpc('review_submit', { p_token_sha256: await linkTokenHash(token), p: { rating: Number(f.get('rating')) || null, body: String(f.get('body') ?? '').slice(0, 2000), show_name: f.get('show_name') === 'on', show_company: f.get('show_company') === 'on' }, p_rate_key: await rateKey(await headers()) });
  } catch (e) { redirect(`${back}?error=${encodeURIComponent(e instanceof DbError ? e.message : 'That did not work. Try again in a moment.')}`); }
  redirect(`${back}?done=1`);
}
