import 'server-only';
import { cookies } from 'next/headers';
import qrcode from 'qrcode-generator';
import { CONSENT_TEXT, prepareContent } from '@almash/kit/esign';
import { signInPost, type Library } from '@almash/kit/investor';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { isLinkToken, linkTokenHash, newLinkToken } from '@/lib/link-token';
import { quoteLink } from '@/features/pay/words';
import { options, site } from '@/lib/site';
import { DONE } from '@/features/account/words';
import { readUnsubscribe } from '../unsubscribe-token';
import type { ProjectReports } from '@/features/account/reports';
import { answerCase } from '../case-studies';
import { CLIENT_COOKIE, readClient, type Reader } from '../client-session';
import { walletReady } from '../wallet';
import { acceptAndSign, applyCode, askAgain, chooseCoin, payDeposit, payHelp, payTest, type PayState } from '../actions/pay';
import { BUSINESS, investorDeps, investorFeedItems, investorFileUrl, type InvestorFile } from '../investor';
import { refuse, view, type Ctx } from './index';
import type { ActResult } from '@almash/kit/native-app/view';
import * as B from './account-build';
import { deleteBegin, deleteFinish, deleteState } from './account-delete';
import { clientFileLink, isFileKind } from './account-files';
import { projectFileName } from './staff-files-logic';
import { saveProjectFile } from '../project-files';
import { confirmJoin } from '../client-join';
import { investorExchange } from './account-investor';

// Views for the account area (REQ-094): the client portal, the investor portal and the emailed-link pages (pay,
// proposal, review, my request, unsubscribe). Each reads what its website page reads and writes through the same
// database call or server action as the page's form.
const me = (c: Ctx) => c.client!;
/** The client, or the Admin who views the account (view-as.ts: the same pages, without one of their writes). */
export const reader = (c: Ctx): Reader => ({ id: c.client ?? '', view: c.view });
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const yes = (v: unknown) => v === true || v === 'true' || v === 'on';
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const said = (s: PayState): ActResult => (s.ok ? { message: s.message || undefined, ...(s.go ? { to: s.go } : {}) } : refuse('refused', s.message));
const token = (c: Ctx, k = 'token') => { const t = c.params[k] ?? ''; return isLinkToken(t) ? t : refuse('not_found', 'That link does not work.', 404); };

// ---------------------------------------------------------------- client writes (the website's clientAct, the same client_post)
function post(kind: string) {
  return async (c: Ctx): Promise<ActResult> => {
    const p: Record<string, unknown> = { kind };
    for (const k of ['id', 'body', 'company', 'second_name', 'second_email', 'country']) if (typeof c.body[k] === 'string') p[k] = str(c.body[k], 4000);
    if (c.params.id) p.project_id = c.params.id;
    if (Number.isInteger(c.body.amount_cents)) p.amount_cents = c.body.amount_cents;
    if ('accept' in c.body) p.accept = yes(c.body.accept);
    if ('approve' in c.body) p.approve = yes(c.body.approve);
    await rpc('client_post', { p_client: me(c), p });
    return { message: DONE[kind] ?? 'Saved.' };
  };
}
/** Any open invoice from the account: a fresh pay link, then the payment screen (the website's payInvoice). */
async function pay(c: Ctx): Promise<ActResult> {
  const invoice = str(c.body.invoice_id, 36);
  if (!/^[0-9a-f-]{36}$/.test(invoice)) refuse('bad_request', 'That invoice was not found.');
  if ((await rpc<boolean>('rate_check', { p_key: `pay:${c.ip}`, p_max: 20, p_window: '1 hour' }).catch(() => false)) === false) refuse('rate', 'That is a lot of tries in a short time. Wait a little and try again.', 429);
  const link = newLinkToken();
  await rpc('crypto_pay_begin', { p: { invoice_id: invoice, client_id: me(c), token_sha256: await linkTokenHash(link) } });
  return { to: `/pay/${link}` };
}
/** A file of the client's own: a 5-minute signed link. A PDF is saved in the app and shared (the share sheet); the calendar
 *  file and the Wallet pass open in the phone's own Calendar and Wallet. */
export async function file(c: Ctx): Promise<ActResult> {
  const kind = c.body.kind, id = kind === 'statement' ? reader(c).view?.view ?? me(c) : str(c.body.id, 36);
  if (!isFileKind(kind) || !/^[0-9a-f-]{36}$/.test(id)) return refuse('bad_request', 'That file was not found.');
  const url = await clientFileLink(kind, reader(c), id);
  if (kind === 'file') return { file: { url, ...projectFileName(str(c.body.name, 60)) } };
  return kind === 'invoice' || kind === 'document' || kind === 'statement' ? { file: { url, name: `${kind}-${id.slice(0, 8)}.pdf`, mime: 'application/pdf' } } : { to: url };
}
/** A file the client puts on their project (the website's POST /account/projects/:id/files). */
async function addFile(c: Ctx): Promise<ActResult> {
  const r = await saveProjectFile(me(c), c.params.id ?? '', c.body.file, c.key ?? null);
  return r.ok ? { message: `Sent: ${r.name}. Your team is told.` } : refuse('refused', r.message, r.status ?? 422);
}
const client = async (c: Ctx) => readClient<B.Me>(reader(c), 'me');

view({ route: '/account', auth: 'client', acts: { terms: post('terms'), pay, file },
  get: async (c) => { const [m, h, k] = await Promise.all([client(c), readClient<B.Home>(reader(c), 'home'), readClient<B.Check[]>(reader(c), 'checks').catch(() => [])]); return B.homeDoc(m, h, k); } });
view({ route: '/account/projects/:id', auth: 'client',
  acts: { milestone_answer: post('milestone_answer'), change_answer: post('change_answer'), change: post('change'), message: post('message'), pay, file, add_file: addFile },
  get: async (c) => {
    const p = /^[0-9a-f-]{36}$/.test(c.params.id ?? '') ? await readClient<B.Project | null>(reader(c), 'project', c.params.id) : null;
    return p ? B.projectDoc(p, walletReady()) : refuse('not_found', 'That project was not found.', 404);
  } });
view({ route: '/account/projects/:id/reports', auth: 'client', get: async (c) => {
  const p = /^[0-9a-f-]{36}$/.test(c.params.id ?? '') ? await readClient<ProjectReports | null>(reader(c), 'reports', c.params.id) : null;
  return p ? B.reportsDoc(p, c.query.get('week')) : refuse('not_found', 'That project was not found.', 404);
} });
view({ route: '/account/updates', auth: 'client', get: async (c) => B.updatesDoc((await readClient<B.Home>(reader(c), 'home')).updates) });
view({ route: '/account/rewards', auth: 'client', get: async (c) => { const r = await readClient<B.Rewards>(reader(c), 'referral'); return B.rewardsDoc(r, `${env.appUrl}/r/${r.code}`); } });
view({ route: '/account/profile', auth: 'client',
  acts: { profile: post('profile'), sign_out_all: async (c) => { await rpc('client_session_end_all', { p_client: me(c) }); return { message: 'You are signed out on every device.' }; }, delete_begin: async (c) => { await deleteBegin(me(c), str(c.body.typed, 20)); return { message: 'We emailed you a link. Open it on this phone to delete the account.' }; } },
  get: async (c) => { const [m, d] = await Promise.all([client(c), deleteState(reader(c))]); return B.profileDoc(m, d); } });
// the emailed link: the token is the key (the client may have no session on this phone)
view({ route: '/account/delete', auth: 'public', get: async () => B.deleteDoc(),
  acts: { finish: async (c) => { await deleteFinish(c.query.get('t') ?? ''); return { message: 'Your account is deleted. We sent a confirmation by email.', reload: false }; } } });

view({ route: '/account/join', auth: 'public', get: async (c) => B.joinDoc(c.query.get('done') === '1'),
  acts: { confirm: async (c) => { await confirmJoin(c.query.get('t') ?? ''); return { to: '/account/join?done=1' }; } } });

// ---------------------------------------------------------------- emailed-link pages
view({ route: '/unsubscribe', auth: 'public',
  get: async (c) => B.unsubscribeDoc(!!readUnsubscribe(c.query.get('e'), c.query.get('t'), env.unsubscribeSecret), c.query.get('done') === '1'),
  acts: { unsubscribe: async (c) => {
    const email = readUnsubscribe(c.query.get('e'), c.query.get('t'), env.unsubscribeSecret);
    if (!email) return refuse('refused', 'This unsubscribe link is not valid.');
    await rpc('unsubscribe', { p_email: email });
    return { to: '/unsubscribe?done=1' };
  } } });
view({ route: '/review/:token', auth: 'public',
  get: async (c) => { const t = c.params.token ?? ''; return B.reviewDoc(isLinkToken(t) ? await rpc<{ ok: boolean; done?: boolean; project?: string }>('review_view', { p_token_sha256: await linkTokenHash(t) }) : { ok: false }, t); },
  acts: { submit: async (c) => {
    await rpc('review_submit', { p_token_sha256: await linkTokenHash(token(c)), p: { rating: Number(c.body.rating) || null, body: str(c.body.body, 2000), show_name: yes(c.body.show_name), show_company: yes(c.body.show_company) }, p_rate_key: c.ip });
    return { message: 'Thank you. Your review is with us.' };
  } } });
const caseAnswer = (what: string, message: string) => async (c: Ctx): Promise<ActResult> => {
  const b = c.body;
  await answerCase(token(c), { do: what, sha256: str(b.sha256, 64), title: str(b.title, 200), challenge: str(b.challenge, 3000), work: str(b.work, 6000), quote: str(b.quote, 600), quote_by: str(b.quote_by, 120), show_name: yes(b.show_name), public_name: str(b.public_name, 120), note: str(b.note, 1000) }, c.ip);
  return { message };
};
view({ route: '/approve/:token', auth: 'public',
  get: async (c) => { const t = c.params.token ?? ''; return B.caseDoc(isLinkToken(t) ? await rpc<B.CaseView | null>('case_view', { p_token_sha256: await linkTokenHash(t) }) : null, t); },
  acts: { approve: caseAnswer('approve', 'Thank you. The text is approved.'), decline: caseAnswer('decline', 'Thank you. Nothing is published.'), withdraw: caseAnswer('withdraw', 'Withdrawn. It is off the site.') } });
view({ route: '/my-request/:token', auth: 'public', acts: { answer: async (c) => {
  await rpc('my_request_answer', { p_token: c.params.token ?? '', p_body: str(c.body.body, 1901), p_rate_key: c.ip });
  return { message: 'Thank you. We have your answer.' };
} }, get: async (c) => {
  const t = c.params.token ?? '';
  const [r, s] = await Promise.all([/^[0-9a-f]{64}$/.test(t) ? rpc<B.Req | null>('my_request', { p_token: t }) : null, site()]);
  return B.myRequestDoc(r, (key, id) => options(s, key).find((o) => o.id === id)?.label ?? id);
} });

/** The payment link (or the bare address on Tron) as QR rows, the same text the website's code holds. */
function qrRows(q: B.Quote): string[] {
  const code = qrcode(0, 'M');
  code.addData(quoteLink(q) ?? q.address);
  code.make();
  const n = code.getModuleCount();
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (code.isDark(y, x) ? '1' : '0')).join(''));
}
view({ route: '/pay/:token', auth: 'public',
  get: async (c) => {
    const t = token(c);
    const v = await rpc<B.PayView | null>('crypto_pay_view', { p_token_sha256: await linkTokenHash(t) });
    if (!v) return refuse('not_found', 'That payment link was not found.', 404);
    return B.payDoc(v, t, v.quote ? qrRows(v.quote) : null, env.dataMode === 'fake');
  },
  acts: {
    coin: async (c) => said(await chooseCoin({ ok: true, message: '' }, form({ link: token(c), asset: str(c.body.asset, 30) }))),
    help: async (c) => said(await payHelp({ ok: true, message: '' }, form({ link: token(c), tx_hash: str(c.body.tx_hash, 120), note: str(c.body.note, 1000) }))),
    test: async (c) => said(await payTest({ ok: true, message: '' }, form({ link: token(c), step: str(c.body.step, 10) })))
  } });
view({ route: '/proposal/:token', auth: 'public',
  get: async (c) => {
    const t = c.params.token ?? '';
    const v = isLinkToken(t) ? await rpc<B.Proposal | null>('proposal_view', { p_token_sha256: await linkTokenHash(t) }) : null;
    const agreement = v?.sow ? await rpc<{ title: string; version: number; body: string } | null>('agreement_current', { p_kind: 'sow' }) : null;
    const sow = agreement && v?.sow ? await prepareContent(agreement, v.sow).catch(() => null) : null;
    return B.proposalDoc(v, t, sow, CONSENT_TEXT);
  },
  acts: {
    // the website's acceptAndSign: the signer's name comes from the proposal, never from the phone
    sign: async (c) => {
      const t = token(c);
      const v = await rpc<B.Proposal | null>('proposal_view', { p_token_sha256: await linkTokenHash(t) });
      if (!v) return refuse('not_found', 'This proposal link is not valid.', 404);
      const f = form({ token: t, signer_name: v.client.name, signed_name: str(c.body.signed_name, 120), content_sha256: str(c.body.content_sha256, 64), version: String(Number(c.body.version) || '') });
      if (yes(c.body.terms)) f.set('terms', 'on');
      if (yes(c.body.consent)) f.set('consent', 'on');
      // signing proves the address, as on the website: the session it starts there (its cookie's value) signs the app in too
      const done = said(await acceptAndSign({ ok: true, message: '' }, f)), session = (await cookies()).get(CLIENT_COOKIE)?.value;
      return session ? Object.assign(done, { token: session }) : done;
    },
    ask: async (c) => said(await askAgain({ ok: true, message: '' }, form({ token: token(c) }))),
    code: async (c) => said(await applyCode({ ok: true, message: '' }, form({ token: token(c), code: str(c.body.code, 60) }))),
    pay: async (c) => said(await payDeposit({ ok: true, message: '' }, form({ token: token(c), invoice_id: str(c.body.invoice_id, 36) })))
  } });

// ---------------------------------------------------------------- investor portal (kit investor; the app's investor token)
const inv = (c: Ctx) => c.investor!;
const library = (c: Ctx) => investorDeps().call<Library>('library', { session: inv(c).session }) as Promise<B.InvLibrary>;
/** Open a library document: the database checks the session; a PDF gets the portal's 5-minute signed link. */
async function open(c: Ctx): Promise<ActResult> {
  const item = str(c.body.item, 36);
  const f = /^[0-9a-f-]{36}$/.test(item) ? await investorDeps().call<InvestorFile>('library_file', { session: inv(c).session, item }).catch(() => null) : null;
  if (!f) return refuse('not_found', 'That document was not found.', 404);
  const to = await investorFileUrl(f);
  return to ? { to: new URL(to, env.appUrl).toString() } : refuse('not_found', 'That document was not found.', 404);
}
const signOut = async (c: Ctx): Promise<ActResult> => { await investorDeps().call('sign_out', { session: inv(c).session }); return { message: 'You are signed out.', reload: false }; };
view({ route: '/investor', auth: 'investor', acts: { open, sign_out: signOut }, get: async (c) => B.investorHomeDoc(BUSINESS, inv(c).me, await library(c), investorFeedItems()) });
view({ route: '/investor/documents', auth: 'investor', acts: { open }, get: async (c) => B.investorDocsDoc(await library(c)) });
view({ route: '/investor/updates', auth: 'investor', acts: { open },
  get: async (c) => { await investorDeps().call('notices_read', { session: inv(c).session }).catch(() => undefined); return B.investorUpdatesDoc(BUSINESS, inv(c).me, investorFeedItems()); } });
view({ route: '/investor/sign-in', auth: 'public',
  get: async () => ({ title: `${BUSINESS} investor portal`, blocks: [{ t: 'quiet', text: 'No password: each sign-in is a one-time link sent to the address on your invitation.' }] }),
  acts: { send: async (c) => {
    const email = str(c.body.email, 254).trim();
    if (!/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(email)) return refuse('bad_request', 'Enter the email address your invitation went to.');
    // the kit's own sign-in form handler: the same email, link and database call as the website
    await signInPost(investorDeps(), new Request(`${env.appUrl}/investor/send-link`, { method: 'POST', body: form({ email }) }));
    return { message: 'If that address belongs to an investor, a sign-in link is on its way. It works once, for 30 minutes.' };
  } } });
view({ route: '/investor/in/:token', auth: 'public', get: async () => ({ title: 'Signing you in', blocks: [] }),
  acts: { exchange: async (c) => {
    const t = await investorExchange(c.params.token ?? '');
    if (!t) return refuse('refused', 'That sign-in link was used or has expired. Ask for a new one.');
    return Object.assign({ message: 'Signed in.' }, { token: t });
  } } });
