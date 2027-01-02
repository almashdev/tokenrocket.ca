'use server';

import { confirmJoin } from '@/server/client-join';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { linkTokenHash, newLinkToken } from "@/lib/link-token";
import { safeNext } from '@almash/kit/security';
import { DbError, rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { kickEmail } from '../email-pipeline';
import { currentClient, endAllClientSessions, endClientSession, startClientSession } from '../client-session';
import { rateKey } from '../request';
import { VIEW_ONLY, viewing } from '../view-as';
import { deleteBegin, deleteFinish } from '../mobile-views/account-delete';

// The client portal's writes. The database checks that the project is the client's own and rate-limits every write.
const NEXT_COOKIE = 'tr_client_next';
/** A page of the client's own account from a form or a cookie, or null. */
const clientPage = (v: unknown): string | null => { const p = typeof v === 'string' ? safeNext(v, '') : ''; return /^\/account(\/(projects|updates|notifications|rewards|profile)[A-Za-z0-9/_-]*)?$/.test(p) ? p : null; };
/** An Admin who views an account (0163) changes nothing: every write of this file asks first, and the database refuses it again. */
async function notInView(back: string): Promise<void> { if (await viewing()) redirect(`${back}${back.includes('?') ? '&' : '?'}error=${encodeURIComponent(VIEW_ONLY)}`); }
export interface ClientState { ok: boolean; message: string }

/** Ask for a sign-in link. The answer is the same whether or not the address has an account. */
export async function requestLink(_p: ClientState, f: FormData): Promise<ClientState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const email = String(f.get('email') ?? '').trim().toLowerCase().slice(0, 254);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter the email address your proposal was sent to.' };
  const token = newLinkToken();
  try {
    await rpc('client_link_begin', { p_email: email, p_token: token, p_token_sha256: await linkTokenHash(token), p_rate_key: await rateKey(await headers()) });
    after(kickEmail);   // after the answer: a slower answer would tell who has an account
    // the link opens in this browser: remember the page the client wanted, for the link's 20 minutes
    const next = clientPage(f.get('next'));
    if (next) (await cookies()).set(NEXT_COOKIE, next, { httpOnly: true, sameSite: 'lax', secure: env.appUrl.startsWith('https://'), path: '/account', maxAge: 1200 });
  } catch (e) { return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again in a moment.' }; }
  return { ok: true, message: 'If that address has a client account, a sign-in link is on its way. It works once, for 20 minutes.' };
}

/** The button on the link's page (a button, so a mail scanner opening the link does not use it up). */
export async function signInWithLink(f: FormData): Promise<void> {
  if (await viewing()) redirect('/account/viewing');
  const t = String(f.get('t') ?? '');
  const id = /^[A-Za-z0-9_-]{20,64}$/.test(t) ? await rpc<string | null>('client_link_use', { p_token_sha256: await linkTokenHash(t) }).catch(() => null) : null;
  if (!id) redirect('/account/sign-in?expired=1');
  if (!(await startClientSession(id))) redirect('/account/sign-in?expired=1');
  const jar = await cookies(), next = clientPage(jar.get(NEXT_COOKIE)?.value);
  jar.delete({ name: NEXT_COOKIE, path: '/account' });
  redirect(next ?? '/account');
}

export async function signOut(): Promise<void> {
  await notInView('/account');
  await endClientSession();
  redirect('/account/sign-in?out=1');
}
/** Sign out on every device, for a lost phone or a shared computer. */
export async function signOutEverywhere(): Promise<void> {
  await notInView('/account/profile');
  const c = await currentClient();
  if (!c) redirect('/account/sign-in');
  try { await endAllClientSessions(c.id); } catch { redirect('/account/profile?error=That+did+not+work.+Try+again+in+a+moment.'); }
  redirect('/account/sign-in?out=1');
}

const KINDS = new Set(['message', 'change', 'change_answer', 'milestone_answer', 'terms', 'profile']);
/** One form shape for every client write: kind plus the fields it needs. Returns to `back` with the result. */
export async function clientAct(f: FormData): Promise<void> {
  const back = safeNext(String(f.get('back') ?? ''), '/account');
  const sep = back.includes('?') ? '&' : '?';
  await notInView(back);
  const c = await currentClient();
  if (!c) redirect(`/account/sign-in?next=${encodeURIComponent(back)}`);
  const kind = String(f.get('kind') ?? '');
  const p: Record<string, unknown> = { kind };
  for (const k of ['project_id', 'id', 'body', 'company', 'second_name', 'second_email', 'country', 'amount_cents']) { const v = f.get(k); if (typeof v === 'string') p[k] = v.slice(0, 4000); }
  if (f.has('accept')) p.accept = f.get('accept') === 'true';
  if (f.has('approve')) p.approve = f.get('approve') === 'true';
  let error: string | null = null;
  if (!KINDS.has(kind)) error = 'That action is not available.';
  else { try { await rpc('client_post', { p_client: c.id, p }); } catch (e) { error = e instanceof DbError ? e.message : 'That did not save. Try again in a moment.'; } }
  revalidatePath(back.split('?')[0]!);
  redirect(error ? `${back}${sep}error=${encodeURIComponent(error)}` : `${back}${sep}done=${encodeURIComponent(kind)}`);
}

/** The notification preferences form: which topics arrive by email, quiet hours and how often. Locked topics are not on it. */
export async function notifySave(f: FormData): Promise<void> {
  await notInView('/account/notifications');
  const c = await currentClient();
  if (!c) redirect('/account/sign-in?next=/account/notifications');
  const h = (k: string) => { const v = String(f.get(k) ?? ''); return /^([0-9]|1[0-9]|2[0-3])$/.test(v) ? Number(v) : null; };
  const freq = String(f.get('frequency') ?? 'instant');
  const p = { email_topics: f.getAll('email').map(String).filter((t) => /^[a-z]{3,20}$/.test(t)).join(','), push_topics: f.getAll('push').map(String).filter((t) => /^[a-z]{3,20}$/.test(t)).join(','),
    frequency: ['instant', 'daily', 'weekly'].includes(freq) ? freq : 'instant', quiet_from: h('quiet_from'), quiet_to: h('quiet_to') };
  let back = '/account/notifications?done=1';
  try { await rpc('client_notify_set', { p_client: c.id, p }); } catch (e) { back = `/account/notifications?error=${encodeURIComponent(e instanceof DbError ? e.message : 'That did not save. Try again.')}`; }
  revalidatePath('/account/notifications');
  redirect(back);
}

/** Delete my account, step 1 (profile): the client typed DELETE; the one-time link is emailed. The same path as the app. */
export async function deleteAsk(f: FormData): Promise<void> {
  await notInView('/account/profile');
  const c = await currentClient();
  if (!c) redirect('/account/sign-in?next=/account/profile');
  let back = '/account/profile?done=delete_sent';
  try { await deleteBegin(c.id, String(f.get('typed') ?? '')); } catch (e) { back = `/account/profile?error=${encodeURIComponent(e instanceof DbError ? e.message : 'That did not work. Try again in a moment.')}`; }
  redirect(back);
}

/** Delete my account, step 2: the emailed link's button. The account is deleted, then this browser is signed out too. */
export async function joinConfirm(f: FormData): Promise<void> {
  if (await viewing()) redirect('/account/viewing');
  const t = String(f.get('t') ?? '');
  try { await confirmJoin(t); } catch (e) { redirect(`/account/join?t=${encodeURIComponent(t)}&error=${encodeURIComponent(e instanceof DbError ? e.message : 'That did not work. Try again in a moment.')}`); }
  redirect('/account/join?done=1');
}
export async function deleteConfirm(f: FormData): Promise<void> {
  if (await viewing()) redirect('/account/viewing');
  const t = String(f.get('t') ?? '');
  try { await deleteFinish(t); } catch (e) { redirect(`/account/delete?t=${encodeURIComponent(t)}&error=${encodeURIComponent(e instanceof DbError ? e.message : 'That did not work. Try again in a moment.')}`); }
  await endClientSession();
  redirect('/account/sign-in?deleted=1');
}
