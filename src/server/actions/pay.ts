'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { completeSignature, createSignRequest, signatureCheck } from '@almash/kit/esign';
import { ensureCustomer, isLinkToken, linkTokenHash, newLinkToken, payLinkFacts, settlePayLink, type FakePayments } from '@almash/kit/payments';
import { DbError, rpc } from '@/lib/db/repo';
import { payDb, payments } from '@/integrations/payments';
import { currentClient, startClientSession } from '../client-session';
import { esign } from '../files';
import { clientIp, rateKey } from '../request';

// The client's money and signature steps: accept the proposal and sign the statement of work (one step, on the
// proposal page, the emailed link is the key), pay an invoice (the deposit on the proposal page, the rest from the
// account). The card goes to the payment provider's own frame, never to this server.
export interface PayState { ok: boolean; message: string; go?: string }
const said = (e: unknown, fallback: string) => (e instanceof DbError && e.code === 'friendly' ? e.message : e instanceof DbError ? e.message : fallback);
async function busy(scope: string, max: number): Promise<boolean> {
  const key = await rateKey(await headers());
  return (await rpc<boolean>('rate_check', { p_key: `${scope}:${key}`, p_max: max, p_window: '1 hour' }).catch(() => false)) === false;
}
interface Accepted { project_id: string; client_id: string; signer_name: string; signer_email: string; fields: Record<string, string>; signed: boolean }

/** Accept the proposal and sign the statement of work shown on the page, in one step. */
export async function acceptAndSign(_p: PayState, f: FormData): Promise<PayState> {
  const token = String(f.get('token') ?? '');
  if (!isLinkToken(token)) return { ok: false, message: 'This proposal link is not valid.' };
  if (await busy('proposal', 30)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  const signedName = String(f.get('signed_name') ?? '').trim().slice(0, 120), consent = f.get('consent') === 'on', terms = f.get('terms') === 'on';
  const shown = String(f.get('content_sha256') ?? ''), signer = String(f.get('signer_name') ?? '');
  if (!terms) return { ok: false, message: 'Tick the box to accept the statement of work and the terms.' };
  const check = signatureCheck({ method: 'typed', signedName, signerName: signer, consent });
  if (!check.ok) return { ok: false, message: check.message };
  try {
    const hash = await linkTokenHash(token);
    const a = await rpc<Accepted>('proposal_accept', { p_token_sha256: hash, p: { terms: true } });
    await startClientSession(a.client_id);
    if (!a.signed) {
      const req = await createSignRequest(esign, { kind: 'sow', subject: `project:${a.project_id}`, partyId: a.client_id, signerName: a.signer_name, signerEmail: a.signer_email, fields: a.fields, expiresIn: '1 day' });
      if (req.contentSha256 !== shown) return { ok: false, message: 'The statement of work changed while the page was open. Reload the page, read it again and sign.' };
      const h = await headers();
      const r = await completeSignature(esign, req.token, { signer_name: a.signer_name }, { method: 'typed', signedName, consent, contentSha256: req.contentSha256, ip: clientIp(h), userAgent: h.get('user-agent')?.slice(0, 400) ?? null });
      if (!r.ok) return { ok: false, message: r.message };
    }
    revalidatePath(`/proposal/${token}`);
    return { ok: true, message: 'Signed. Your project is booked: pay the deposit below to start the work.' };
  } catch (e) { return { ok: false, message: said(e, 'That did not save. Nothing was signed: try again in a moment.') }; }
}

interface Begin { payreq_id: string; reference: string; amount_cents: number; currency: string; party: { id: string; email: string; name: string }; customer_id: string | null }
async function begin(invoiceId: string, who: { client_id?: string; proposal_token_sha256?: string }): Promise<string> {
  const { adapter } = payments();
  const link = newLinkToken();
  const b = await rpc<Begin>('invoice_pay_begin', { p: { invoice_id: invoiceId, ...who, token_sha256: await linkTokenHash(link) } });
  const customerId = await ensureCustomer(adapter, payDb, b.party, b.customer_id);
  const intent = await adapter.createIntent({ amountCents: b.amount_cents, currency: b.currency, customerId, capture: 'manual', description: `TokenRocket invoice ${b.reference}`,
    metadata: { reference: b.reference, payment_request_id: b.payreq_id, purpose: 'link_charge' }, idempotencyKey: `payreq:${b.payreq_id}` });
  await rpc('payreq_attach', { p_id: b.payreq_id, p_intent: intent.id });
  return link;
}

/** The deposit, from the proposal page (the proposal link is the key). */
export async function payDeposit(_p: PayState, f: FormData): Promise<PayState> {
  const token = String(f.get('token') ?? ''), invoice = String(f.get('invoice_id') ?? '');
  if (!isLinkToken(token) || !/^[0-9a-f-]{36}$/.test(invoice)) return { ok: false, message: 'That invoice was not found.' };
  if (await busy('pay', 20)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  try { return { ok: true, message: '', go: `/proposal/${token}?pay=${await begin(invoice, { proposal_token_sha256: await linkTokenHash(token) })}#pay` }; }
  catch (e) { return { ok: false, message: said(e, 'Card payments are not available right now. Try again in a moment, or reply to your proposal email.') }; }
}

/** Any open invoice, from the client's account. */
export async function payInvoice(_p: PayState, f: FormData): Promise<PayState> {
  const c = await currentClient();
  if (!c) return { ok: false, message: 'Your session ended. Sign in again.' };
  const invoice = String(f.get('invoice_id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(invoice)) return { ok: false, message: 'That invoice was not found.' };
  if (await busy('pay', 20)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  try { return { ok: true, message: '', go: `/pay/${await begin(invoice, { client_id: c.id })}` }; }
  catch (e) { return { ok: false, message: said(e, 'Card payments are not available right now. Try again in a moment, or write to us.') }; }
}

/** After the card was confirmed in the provider's frame (and on return from the bank's check): read it again and record it. */
export async function settlePayment(link: string): Promise<PayState> {
  if (await busy('pay-settle', 60)) return { ok: false, message: 'That is a lot of tries in a short time. Wait a little and try again.' };
  try {
    const f = await payLinkFacts(payDb, link);
    if (!f) return { ok: false, message: 'This payment link is not valid.' };
    if (f.status === 'paid') return { ok: true, message: '' };
    if (f.status !== 'open') return { ok: false, message: 'This payment link has expired. Start again from your invoice.' };
    const r = await settlePayLink(payments().adapter, payDb, f);
    return r.ok ? { ok: true, message: '' } : { ok: false, message: r.message };
  } catch (e) { return { ok: false, message: said(e, 'The payment could not be confirmed. Nothing was charged twice: try again.') }; }
}

/** Tests and local work only: the fake provider plays the card frame with Stripe's test cards. Refused otherwise. */
export async function payWithTestCard(_p: PayState, f: FormData): Promise<PayState> {
  const { adapter, mode } = payments();
  if (mode !== 'fake') return { ok: false, message: 'That action is not available.' };
  const link = String(f.get('link') ?? '');
  const facts = await payLinkFacts(payDb, link);
  if (!facts?.intent_id || facts.status !== 'open') return { ok: false, message: 'This payment link is not open.' };
  try { await (adapter as FakePayments).confirm(facts.intent_id, { number: String(f.get('card') ?? '4242424242424242') }); } catch { /* a declined test card: the settle below records it */ }
  const r = await settlePayment(link);
  revalidatePath('/', 'layout');
  return r.ok ? { ok: true, message: 'Paid. Thank you.' } : r;
}
