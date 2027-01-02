'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { completeSignature, createSignRequest, signatureCheck } from '@almash/kit/esign';
import { DbError, rpc } from '@/lib/db/repo';
import { fakeChainControls } from '@/integrations/crypto-chain/adapter';
import { pickRates } from '@/integrations/rates/adapter';
import { HELP } from '@/features/pay/words';
import { ASKED } from '@/features/proposal/words';
import { quoteUnits } from '@/lib/crypto/amount';
import { receiveAddress } from '@/lib/crypto/xpub';
import { env } from '@/lib/env';
import { isLinkToken, linkTokenHash, newLinkToken } from '@/lib/link-token';
import { cryptoWatchJob } from '../jobs/crypto';
import { currentClient, startClientSession } from '../client-session';
import { esign } from '../files';
import { clientIp, rateKey } from '../request';
import { VIEW_ONLY, viewing } from '../view-as';

// The client's money and signature steps: accept the proposal and sign the statement of work (one step, on the
// proposal page, the emailed link is the key), then pay an invoice in crypto on its payment page: the client picks a
// coin, the server prices it at a held rate and the database gives it a unique amount (or, on Bitcoin with an xpub, an
// address of the invoice's own). Funds go straight to our own wallet; this server never holds a key.
export interface PayState { ok: boolean; message: string; go?: string; typed?: string }
const said = (e: unknown, fallback: string) => (e instanceof DbError && e.code === 'friendly' ? e.message : e instanceof DbError ? e.message : fallback);
async function busy(scope: string, max: number): Promise<boolean> {
  const key = await rateKey(await headers());
  return (await rpc<boolean>('rate_check', { p_key: `${scope}:${key}`, p_max: max, p_window: '1 hour' }).catch(() => false)) === false;
}
interface Accepted { project_id: string; client_id: string; signer_name: string; signer_email: string; fields: Record<string, string>; signed: boolean }

/** Accept the proposal and sign the statement of work shown on the page, in one step. */
export async function acceptAndSign(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const token = String(f.get('token') ?? '');
  if (!isLinkToken(token)) return { ok: false, message: 'This proposal link is not valid.' };
  if (await busy('proposal', 30)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  const version = Number(f.get('version')) || undefined;
  const signedName = String(f.get('signed_name') ?? '').trim().slice(0, 120), consent = f.get('consent') === 'on', terms = f.get('terms') === 'on';
  const shown = String(f.get('content_sha256') ?? ''), signer = String(f.get('signer_name') ?? '');
  if (!terms) return { ok: false, message: 'Tick the box to accept the statement of work and the terms.' };
  const check = signatureCheck({ method: 'typed', signedName, signerName: signer, consent });
  if (!check.ok) return { ok: false, message: check.message };
  try {
    const hash = await linkTokenHash(token);
    const a = await rpc<Accepted>('proposal_accept', { p_token_sha256: hash, p: { terms: true, ...(version ? { version } : {}) } });
    // signed before: the emailed link no longer opens an account, the client signs in with a fresh link
    if (!a.signed) {
      await startClientSession(a.client_id);
      const req = await createSignRequest(esign, { kind: 'sow', subject: `project:${a.project_id}`, partyId: a.client_id, signerName: a.signer_name, signerEmail: a.signer_email, fields: a.fields, expiresIn: '1 day' });
      if (req.contentSha256 !== shown) { revalidatePath(`/proposal/${token}`); return { ok: false, message: 'The statement of work changed while the page was open. Reload the page, read it again and sign.' }; }
      const h = await headers();
      const r = await completeSignature(esign, req.token, { signer_name: a.signer_name }, { method: 'typed', signedName, consent, contentSha256: req.contentSha256, ip: clientIp(h), userAgent: h.get('user-agent')?.slice(0, 400) ?? null });
      if (!r.ok) return { ok: false, message: r.message };
    }
    revalidatePath(`/proposal/${token}`);
    return { ok: true, message: 'Signed. Your project is booked.' };
  } catch (e) { revalidatePath(`/proposal/${token}`); return { ok: false, message: said(e, 'That did not save. Nothing was signed: try again in a moment.') }; }
}

/** A closed proposal: one press asks for a fresh one. The database makes one To do for the person who wrote it. */
export async function askAgain(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const token = String(f.get('token') ?? '');
  if (!isLinkToken(token)) return { ok: false, message: 'This proposal link is not valid.' };
  try { await rpc('proposal_ask_again', { p_token_sha256: await linkTokenHash(token), p_rate_key: await rateKey(await headers()) }); }
  catch (e) { return { ok: false, message: said(e, 'That did not send. Try again in a moment.') }; }
  revalidatePath(`/proposal/${token}`);
  return { ok: true, message: ASKED };
}

/** A discount code on an open proposal. The database checks it, counts the tries and writes the new total. */
export async function applyCode(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const token = String(f.get('token') ?? ''), typed = String(f.get('code') ?? '').slice(0, 60);
  if (!isLinkToken(token)) return { ok: false, message: 'This proposal link is not valid.' };
  try {
    const r = await rpc<PayState>('proposal_code_apply', { p_token_sha256: await linkTokenHash(token), p_code: typed, p_rate_key: await rateKey(await headers()) });
    if (r.ok) revalidatePath(`/proposal/${token}`);
    return { ok: r.ok, message: r.message, typed };
  } catch (e) { return { ok: false, message: said(e, 'That did not work. Try again in a moment.'), typed }; }
}

async function begin(invoiceId: string, who: { client_id?: string; proposal_token_sha256?: string }): Promise<string> {
  const link = newLinkToken();
  await rpc('crypto_pay_begin', { p: { invoice_id: invoiceId, ...who, token_sha256: await linkTokenHash(link) } });
  return link;
}

/** The deposit, from the proposal page (the proposal link is the key). */
export async function payDeposit(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const token = String(f.get('token') ?? ''), invoice = String(f.get('invoice_id') ?? '');
  if (!isLinkToken(token) || !/^[0-9a-f-]{36}$/.test(invoice)) return { ok: false, message: 'That invoice was not found.' };
  if (await busy('pay', 20)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  try { return { ok: true, message: '', go: `/pay/${await begin(invoice, { proposal_token_sha256: await linkTokenHash(token) })}` }; }
  catch (e) { return { ok: false, message: said(e, 'The payment page could not open just now. Try again in a moment, or reply to your proposal email.') }; }
}

/** Any open invoice, from the client's account. */
export async function payInvoice(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const c = await currentClient();
  if (!c) return { ok: false, message: 'Your session ended. Sign in again.' };
  const invoice = String(f.get('invoice_id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(invoice)) return { ok: false, message: 'That invoice was not found.' };
  if (await busy('pay', 20)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  try { return { ok: true, message: '', go: `/pay/${await begin(invoice, { client_id: c.id })}` }; }
  catch (e) { return { ok: false, message: said(e, 'The payment page could not open just now. Try again in a moment, or write to us.') }; }
}

interface Prepared { asset: { code: string; chain: string; symbol: string; decimals: number; tag_decimals: number; stable: string | null; rate_id: string }; currency: string; due_cents: number
  wallet_id: string; xpub: string | null; derived: { index: number; address: string } | null; next_index: number | null }

/** The client picks a coin: price what is due at the market rate (a stablecoin in its own currency is one to one),
 *  give a Bitcoin invoice its own address when the wallet has an xpub, and hold the amount for the window. */
export async function chooseCoin(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const link = String(f.get('link') ?? ''), asset = String(f.get('asset') ?? '');
  if (!isLinkToken(link) || !/^[a-z0-9]{2,10}-[a-z]{3,10}$/.test(asset)) return { ok: false, message: 'Pick a coin from the list.' };
  if (await busy('quote', 40)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  try {
    const hash = await linkTokenHash(link);
    const pr = await rpc<Prepared>('crypto_quote_prepare', { p_token_sha256: hash, p_asset: asset });
    let rate = '1', source = 'peg';
    if (pr.asset.stable !== pr.currency) { const r = await pickRates(); rate = await r.rate(pr.asset.rate_id, pr.currency); source = r.source; }
    const base = quoteUnits(pr.due_cents, rate, pr.asset.decimals, pr.asset.tag_decimals);
    const own = pr.xpub && !pr.derived && pr.next_index !== null ? { index: pr.next_index, address: receiveAddress(pr.xpub, pr.next_index) } : {};
    await rpc('crypto_quote_make', { p_token_sha256: hash, p: { asset_code: pr.asset.code, wallet_id: pr.wallet_id, rate, rate_source: source, base_units: base.toString(), ...own } });
  } catch (e) { return { ok: false, message: said(e, 'We could not get a price for that coin just now. Try again in a moment or pick another coin.') }; }
  revalidatePath(`/pay/${link}`);
  return { ok: true, message: '' };
}

/** "I paid, but it does not show": the client names the transaction. The database tells Finance; nothing is credited here. */
export async function payHelp(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const link = String(f.get('link') ?? '');
  if (!isLinkToken(link)) return { ok: false, message: 'This payment link is not valid.' };
  try { await rpc('crypto_help', { p_token_sha256: await linkTokenHash(link), p: { tx_hash: String(f.get('tx_hash') ?? '').trim().slice(0, 120), note: String(f.get('note') ?? '').slice(0, 1000) }, p_rate_key: await rateKey(await headers()) }); }
  catch (e) { return { ok: false, message: said(e, 'That did not send. Try again in a moment.') }; }
  return { ok: true, message: HELP.done };
}

interface QuoteView { quote: { asset_code: string; chain: string; address: string; amount_units: string } | null }
const fakeHash = (chain: string) => {
  const hex = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return chain === 'ethereum' || chain === 'base' ? `0x${hex}` : chain === 'solana' ? hex.replace(/[0OIl]/g, 'a').padEnd(88, 'b').slice(0, 88) : hex;
};
/** Local runs and CI only: plays the client's wallet. `step` send puts the exact amount on the fake chain, short
 *  half of it and over twice; confirm gives it every confirmation. Then the watcher runs at once. Refused outside fake data mode. */
export async function payTest(_p: PayState, f: FormData): Promise<PayState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  if (env.dataMode !== 'fake') return { ok: false, message: 'That action is not available.' };
  const { fakeSend, fakeConfirmAll } = await fakeChainControls();
  const link = String(f.get('link') ?? '');
  if (!isLinkToken(link)) return { ok: false, message: 'This payment link is not valid.' };
  const v = await rpc<QuoteView | null>('crypto_pay_view', { p_token_sha256: await linkTokenHash(link) });
  const q = v?.quote;
  if (!q) return { ok: false, message: 'Pick a coin first.' };
  const step = f.get('step'), units = BigInt(q.amount_units);
  if (step === 'confirm') fakeConfirmAll(q.asset_code, q.address);
  else fakeSend({ asset_code: q.asset_code, tx_hash: fakeHash(q.chain), idx: 0, to: q.address, from: null, units: String(step === 'short' ? units / 2n : step === 'over' ? units * 2n : units), block: null, confirmations: 0, at: new Date().toISOString() });
  await cryptoWatchJob();
  revalidatePath('/', 'layout');
  return { ok: true, message: '' };
}
