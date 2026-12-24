// The client portal, the investor portal and the emailed-link pages as view documents (REQ-094). Pure: each function takes
// the data the website page reads (the same database call) and returns a ViewDoc with the page's own words, in its order.
// No server imports, so node tests run it (account-build.test.ts).
import type { Act, Block, Item, ViewDoc } from '@almash/kit/native-app/view';
import { longDate, money } from '../../lib/money.ts';
import { shortWhen } from '../../lib/dates.ts';
import { chainName, txUrl } from '../../lib/crypto/chains.ts';
import { STATUS, UPDATE } from '../../features/account/words.ts';

const act = (a: string, label: string, o: Omit<Act, 'act' | 'label'> = {}): Act => ({ act: a, label, ...o });
const note = (text: string, tone: 'ok' | 'warn' | 'bad' | 'accent' = 'accent'): Block => ({ t: 'note', tone, text });
const card = (...blocks: Block[]): Block => ({ t: 'card', blocks });
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto', timeZoneName: 'short' });
const updateText = (u: { code: string; vars: Record<string, unknown> }) => UPDATE[u.code]?.(u.vars) ?? 'An update on your project.';

// ---------------------------------------------------------------- client portal
export interface Check { code: string; severity: string; message: string; fix: string }
/** The account frame's notices (client_checks): each with its fix. */
export const checkBlocks = (checks: Check[]): Block[] => checks.map((k) => card(note(k.message, k.severity === 'block' ? 'bad' : 'warn'), { t: 'button', label: 'Fix it now', to: k.fix, kind: 'quiet' }));
const FOOT: Block = { t: 'quiet', text: 'Questions? Write on your project page, or reply to any email from us.' };

export interface Me { id: string; name: string; email: string; company: string | null; country: string | null; second_name: string | null; second_email: string | null; terms_ok: boolean; terms_version: string; delete_asked_at: string | null }
export interface Home {
  projects: Array<{ id: string; number: string; project_name: string; status: string; currency: string; next: { title: string; due_on: string | null; status: string } | null; open_cents: number; to_answer: number }>;
  proposals: Array<{ number: string; project_name: string; expires_at: string; token: string; total_cents: number; currency: string }>;
  invoices: Array<{ id: string; number: string; label: string; status: string; total_cents: number; paid_cents: number; currency: string; due_on: string; project_id: string; overdue: boolean }>;
  updates: Array<{ code: string; at: string; vars: Record<string, unknown> }>;
}
export function homeDoc(c: Me, h: Home, checks: Check[]): ViewDoc {
  if (!c.terms_ok) return { title: 'Our terms have changed', path: '/account', blocks: [...checkBlocks(checks), card(
    { t: 'p', text: `We updated the TokenRocket terms (version ${c.terms_version}). Read them, then accept them to open your account. Your signed statements of work stay as they were signed.` },
    { t: 'button', label: 'Read the terms', to: '/terms', kind: 'quiet' },
    { t: 'button', label: 'I accept the updated terms', act: act('terms', 'I accept the updated terms') })] };
  const open = h.invoices.filter((i) => i.status === 'open');
  const blocks: Block[] = [...checkBlocks(checks)];
  if (h.proposals.length) blocks.push({ t: 'list', title: 'Proposals waiting for you', items: h.proposals.map((p) => ({ id: p.token, title: `${p.number} ${p.project_name}`, detail: `${money(p.total_cents, p.currency)}, open until ${longDate(p.expires_at)}`, trailing: 'Open', to: `/proposal/${p.token}` })) });
  blocks.push({ t: 'h2', text: 'Your projects' });
  if (h.projects.length) for (const p of h.projects) blocks.push({ t: 'card', to: `/account/projects/${p.id}`, blocks: [
    { t: 'h3', text: p.project_name }, { t: 'quiet', text: `${p.number} · ${STATUS[p.status] ?? p.status}` },
    ...(p.next ? [{ t: 'p', text: `Next: ${p.next.title}${p.next.due_on ? `, ${longDate(p.next.due_on)}` : ''}` } as Block] : []),
    ...(p.to_answer > 0 ? [note(`${p.to_answer} waiting for your answer`, 'warn')] : []),
    ...(p.open_cents > 0 ? [{ t: 'p', text: `Due: ${money(p.open_cents, p.currency)}` } as Block] : [])] });
  else blocks.push({ t: 'quiet', text: 'Your projects appear here once you accept a proposal.' });
  if (open.length) {
    blocks.push({ t: 'h2', text: 'Invoices to pay' });
    for (const i of open) blocks.push(card({ t: 'p', text: `${i.number} ${i.label}: ${money(i.total_cents - i.paid_cents, i.currency)}, due ${longDate(i.due_on)}${i.overdue ? ' (overdue)' : ''}` },
      { t: 'button', label: `Pay ${money(i.total_cents - i.paid_cents, i.currency)}`, act: act('pay', 'Pay', { params: { invoice_id: i.id } }) }));
  }
  blocks.push({ t: 'list', title: 'Latest updates', items: h.updates.slice(0, 5).map((u, i) => ({ id: String(i), title: updateText(u), detail: longDate(u.at) })), empty: 'Nothing yet.' },
    { t: 'button', label: 'See every update', to: '/account/updates', kind: 'quiet' }, { t: 'button', label: 'Client guide', to: '/guide', kind: 'quiet' }, FOOT);
  return { title: `Hello ${c.name.split(/\s+/)[0]}`, path: '/account', blocks };
}

export interface Project {
  id: string; number: string; project_name: string; status: string; currency: string; starts_on: string | null; signed_at: string | null; lead: string | null;
  proposal: { summary: string | null; lines: Array<{ name: string; detail: string | null; qty: number; amount_cents: number }>; subtotal_cents: number; tax_cents: number; total_cents: number; token: string | null };
  milestones: Array<{ id: string; title: string; due_on: string | null; status: string; note: string | null; needs_approval: boolean; done_at: string | null }>;
  invoices: Array<{ id: string; number: string; kind: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; issued_at: string }>;
  changes: Array<{ id: string; body: string; status: string; amount_cents: number | null; weeks: number | null; answer: string | null; asked_by: string; created_at: string }>;
  messages: Array<{ author: string; from: string | null; body: string; at: string }>;
  documents: Array<{ id: string; kind: string; filename: string | null; created_at: string }>;
}
const MS: Record<string, string> = { open: 'Planned', review: 'Waiting for your approval', done: 'Done' };
const changeLine = (s: Project['changes'][number], cur: string) => s.status === 'asked' ? 'We are pricing it.' : s.status === 'quoted' ? `Priced: ${s.amount_cents ? `${money(s.amount_cents, cur)} before tax` : 'no charge'}${s.weeks ? `, ${s.weeks} week(s) more` : ''}.`
  : s.status === 'accepted' ? 'Accepted.' : s.status === 'declined' ? 'Declined.' : 'Withdrawn.';
export function projectDoc(p: Project, walletOn: boolean): ViewDoc {
  const open = !['closed', 'cancelled'].includes(p.status);
  const b: Block[] = [{ t: 'button', label: 'Projects', to: '/account', kind: 'quiet' },
    { t: 'p', text: `${p.number} · ${STATUS[p.status] ?? p.status}${p.lead ? ` · Your lead: ${p.lead}` : ''}${p.starts_on ? ` · Started ${longDate(p.starts_on)}` : ''}` }];
  if (p.proposal.token) b.push(card(note('Next: sign the statement of work and pay the deposit.', 'warn'), { t: 'button', label: 'Sign and pay', to: `/proposal/${p.proposal.token}` }));
  b.push({ t: 'h2', text: 'Milestones' }, { t: 'button', label: 'Add the dates to my calendar', act: act('file', 'Add the dates to my calendar', { params: { kind: 'calendar', id: p.id } }), kind: 'quiet' });
  if (walletOn) b.push({ t: 'button', label: 'Add to Apple Wallet', act: act('file', 'Add to Apple Wallet', { params: { kind: 'wallet', id: p.id } }), kind: 'quiet' });
  if (p.milestones.length) for (const m of p.milestones) {
    const inner: Block[] = [{ t: 'h3', text: m.title }, { t: 'quiet', text: `${MS[m.status] ?? m.status}${m.due_on ? ` · ${longDate(m.due_on)}` : ''}` }, ...(m.note ? [{ t: 'p', text: m.note } as Block] : [])];
    if (m.status === 'review') inner.push({ t: 'button', label: 'Approve', act: act('milestone_answer', 'Approve', { params: { id: m.id, approve: true } }) },
      { t: 'form', id: `chg-${m.id}`, fields: [{ id: 'body', kind: 'long', label: 'What should we change?', required: true }], submit: act('milestone_answer', 'Ask for changes', { kind: 'quiet', params: { id: m.id, approve: false } }) });
    b.push(card(...inner));
  } else b.push({ t: 'quiet', text: 'Your lead adds the milestones and their dates here.' });

  b.push({ t: 'h2', text: 'Invoices' });
  if (p.invoices.length) for (const i of p.invoices) b.push(card({ t: 'p', text: `${i.number} ${i.label}: ${money(i.total_cents, p.currency)} · ${i.status === 'paid' ? 'Paid' : `Due ${longDate(i.due_on)}`}` },
    { t: 'button', label: 'PDF', act: act('file', 'PDF', { params: { kind: 'invoice', id: i.id } }), kind: 'quiet' },
    ...(i.status === 'open' && !(i.kind === 'deposit' && p.proposal.token) ? [{ t: 'button', label: `Pay ${money(i.total_cents - i.paid_cents, p.currency)}`, act: act('pay', 'Pay', { params: { invoice_id: i.id } }) } as Block] : [])));
  else b.push({ t: 'quiet', text: 'No invoices yet.' });

  b.push({ t: 'h2', text: 'Documents' });
  if (p.documents.length) for (const d of p.documents) b.push({ t: 'button', kind: 'quiet', label: `${d.kind === 'signed_sow' ? 'Signed statement of work (certified copy)' : d.filename ?? 'Document'}, ${longDate(d.created_at)}`, act: act('file', 'Open', { params: { kind: 'document', id: d.id } }) });
  else b.push({ t: 'quiet', text: p.signed_at ? 'Your certified copy is being made. It appears here in a minute.' : 'Your signed statement of work appears here once you sign it.' });

  b.push({ t: 'h2', text: 'Changes to the scope' });
  for (const s of p.changes) b.push(card({ t: 'p', text: s.body }, { t: 'quiet', text: changeLine(s, p.currency) }, ...(s.answer ? [{ t: 'p', text: s.answer } as Block] : []),
    ...(s.status === 'quoted' ? [{ t: 'button', label: 'Accept the change', act: act('change_answer', 'Accept the change', { params: { id: s.id, accept: true } }) } as Block,
      { t: 'button', label: 'Decline', kind: 'quiet', act: act('change_answer', 'Decline', { params: { id: s.id, accept: false } }) } as Block] : [])));
  if (open) b.push({ t: 'form', id: 'change', fields: [{ id: 'body', kind: 'long', label: 'Ask for a change: what should we add, drop or move?', required: true }], submit: act('change', 'Send the change', { kind: 'quiet' }) });

  b.push({ t: 'h2', text: 'Messages' }, { t: 'form', id: 'message', fields: [{ id: 'body', kind: 'long', label: 'Write to the team', required: true }], submit: act('message', 'Send message') });
  for (const m of p.messages) b.push(card({ t: 'quiet', text: `${m.author === 'client' ? 'You' : m.from ?? 'The team'}, ${longDate(m.at)}` }, { t: 'p', text: m.body }));

  b.push({ t: 'h2', text: 'What we agreed' }, ...(p.proposal.summary ? [{ t: 'p', text: p.proposal.summary } as Block] : []),
    { t: 'kv', rows: p.proposal.lines.map((l): [string, string] => [`${l.name}${l.qty > 1 ? ` x ${l.qty}` : ''}`, money(l.amount_cents, p.currency)]) },
    { t: 'p', text: `Total ${money(p.proposal.total_cents, p.currency)}${p.proposal.tax_cents > 0 ? ' with HST' : ''}` }, FOOT);
  return { title: p.project_name, path: `/account/projects/${p.id}`, blocks: b };
}

export const updatesDoc = (updates: Home['updates']): ViewDoc => ({ title: 'Updates', path: '/account/updates', blocks: [{ t: 'list',
  items: updates.map((u, i) => ({ id: String(i), title: `${updateText(u)}${u.vars.number ? ` (${String(u.vars.number)})` : ''}`, detail: longDate(u.at) })),
  empty: 'Nothing yet. Each step of your project shows here and arrives by email.' }] });

export interface Rewards { code: string; active: boolean; reward_bp: number; sent: number; won: number; rewards: Array<{ id: string; project: string; currency: string; amount_cents: number; status: string; created_at: string; paid_at: string | null }> }
export const rewardsDoc = (r: Rewards, link: string): ViewDoc => ({ title: 'Rewards', path: '/account/rewards', blocks: [
  { t: 'h2', text: 'Your referral link' },
  { t: 'p', text: `Know a team that needs a launch plan? Send them your link. ${r.reward_bp ? `When they become a client and pay, you earn ${(r.reward_bp / 100).toFixed(r.reward_bp % 100 ? 2 : 0)}% of what they pay.` : 'We are setting your reward rate. The link already counts the teams you send.'}` },
  { t: 'code', text: link, copy: true },
  { t: 'p', text: `Teams sent: ${r.sent}. Became clients: ${r.won}.${!r.active ? ' Your link is switched off. Write to us to turn it on.' : ''}` },
  { t: 'list', title: 'Your rewards', items: r.rewards.map((x) => ({ id: x.id, title: `${x.project}: ${money(x.amount_cents, x.currency)}`, detail: x.status === 'paid' ? `sent ${shortWhen(x.paid_at)}` : 'recorded, we send it by hand and email you' })),
    empty: 'No reward yet. It appears here when a team you sent us pays.' }] });

export interface DeleteState { blocker: string | null; email: string; sent_at: string | null; minutes: number }
/** The profile, with Delete my account: what stops it, or type DELETE and get the emailed link. */
export function profileDoc(c: Me, d: DeleteState): ViewDoc {
  const del: Block[] = [{ t: 'h2', text: 'Delete my account' },
    { t: 'p', text: 'We delete your account and your personal details: your email address, phone, second contact, sign-in, phone alerts and choices. We keep invoices, payments and signed statements of work, as the law requires. This cannot be undone.' }];
  if (d.blocker) del.push(note(d.blocker, 'warn'));
  else {
    if (d.sent_at) del.push(note(`We emailed a link to ${d.email} at ${time(d.sent_at)}. Open it to delete the account. It works once, for ${d.minutes} minutes.`, 'ok'));
    del.push({ t: 'form', id: 'delete', fields: [{ id: 'typed', kind: 'text', label: 'Type DELETE to confirm', required: true, hint: 'DELETE' }],
      submit: act('delete_begin', d.sent_at ? 'Email me a new link' : 'Email me the link to delete', { kind: 'danger' }) });
  }
  return { title: 'Profile', path: '/account/profile', blocks: [
    { t: 'h2', text: 'Your details' }, { t: 'p', text: `${c.name}, ${c.email}. To change the name or email on a signed statement of work, write to us on your project page.` },
    { t: 'form', id: 'profile', fields: [{ id: 'company', kind: 'text', label: 'Company', value: c.company ?? '' }, { id: 'second_name', kind: 'text', label: 'Second contact name', value: c.second_name ?? '' },
      { id: 'second_email', kind: 'email', label: 'Second contact email', value: c.second_email ?? '' }], submit: act('profile', 'Save profile') },
    ...del] };
}
/** The emailed delete link's page: a button, so a mail scanner opening the link does not use it. */
export const deleteDoc = (): ViewDoc => ({ title: 'Delete your account', path: '/account/delete', blocks: [card(
  { t: 'p', text: 'Press the button to delete your TokenRocket client account now. You are signed out on every device. This cannot be undone.' },
  { t: 'button', label: 'Delete my account now', act: act('finish', 'Delete my account now', { kind: 'danger', confirm: 'Delete your TokenRocket account now? This cannot be undone.' }) })] });

// ---------------------------------------------------------------- emailed-link pages
export function unsubscribeDoc(valid: boolean, done: boolean): ViewDoc {
  if (done) return { title: 'You are unsubscribed', blocks: [{ t: 'p', text: 'You will get no more marketing email from TokenRocket. Messages about an open enquiry still arrive.' }] };
  if (!valid) return { title: 'Unsubscribe from TokenRocket email', blocks: [{ t: 'p', text: 'This unsubscribe link is not valid. Use the link at the bottom of the newest email we sent you.' }] };
  return { title: 'Unsubscribe from TokenRocket email', blocks: [{ t: 'p', text: 'Stop TokenRocket marketing email to this address. Messages about an open enquiry still arrive.' }, { t: 'button', label: 'Unsubscribe', act: act('unsubscribe', 'Unsubscribe') }] };
}

export function reviewDoc(v: { ok: boolean; done?: boolean; project?: string }, token: string): ViewDoc {
  const path = `/review/${token}`;
  if (!v.ok) return { title: 'This review link does not work', path, blocks: [{ t: 'p', text: 'The link may be incomplete. Open it again from the email, or sign in to your account and write to the team on your project page.' }, { t: 'button', label: 'Sign in to your account', to: '/account/sign-in', kind: 'quiet' }] };
  if (v.done) return { title: 'Thank you', path, blocks: [{ t: 'p', text: `Your review of ${v.project} is with us. We read every one.` }] };
  return { title: `How did ${v.project} go?`, path, blocks: [{ t: 'form', id: 'review', fields: [
    { id: 'rating', kind: 'select', label: 'Your rating', required: true, options: [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}${n === 1 ? ' (poor)' : n === 5 ? ' (excellent)' : ''}` })) },
    { id: 'body', kind: 'long', label: 'A few words (optional)' }, { id: 'show_name', kind: 'switch', label: 'You may show my first name with my review', value: false }], submit: act('submit', 'Send my review') },
  { t: 'quiet', text: 'We read every review. We publish only ones you wrote, and only after we check them.' }] };
}

export interface Req { number: string; status: string; project_name: string; stage: string | null; budget_band: string | null; timeline: string | null; chain: string | null; services: string[]; created_at: string }
const REQ: Record<string, string> = { new: 'Received. A team member will reply by email.', reviewing: 'In review. We are preparing our reply.', proposal: 'A proposal has been sent. Check your email.', won: 'Accepted. Welcome aboard.', lost: 'Closed.', cancelled: 'Closed.' };
export function myRequestDoc(r: Req | null, label: (key: string, id: string | null) => string | null): ViewDoc {
  if (!r) return { title: 'This link has no request', blocks: [{ t: 'p', text: 'The link may be incomplete. Open it again from your confirmation email, or send a new enquiry.' }, { t: 'button', label: 'Send a new enquiry', to: '/contact', kind: 'quiet' }] };
  const rows: Array<[string, string | null]> = [['Reference', r.number], ['Project', r.project_name], ['Stage', label('form.stages', r.stage)], ['Budget range', label('form.budget_bands', r.budget_band)], ['Chain', r.chain], ['Timeline', r.timeline],
    ['Services', r.services.join(', ') || null], ['Sent', new Date(r.created_at).toLocaleDateString('en-CA', { dateStyle: 'long' })]];
  return { title: `Request ${r.number}`, blocks: [{ t: 'p', text: REQ[r.status] ?? 'Received.' }, { t: 'kv', rows: rows.filter((x): x is [string, string] => !!x[1]) }, { t: 'quiet', text: 'Need to change something? Reply to your confirmation email.' }] };
}

export interface Quote { asset_code: string; symbol: string; chain: string; name: string; decimals: number; address: string; amount_units: string; amount: string; received: string; derived: boolean; rate: string
  rate_source: string; currency: string; due_cents: number; status: string; late: boolean; expires_at: string; confirmations: number; transfers: Array<{ tx_hash: string; amount: string; confirmations: number; status: string }> }
export interface PayView { number: string; label: string; kind: string; project: string; project_name: string; project_id: string; currency: string; subtotal_cents: number; tax_cents: number; total_cents: number
  paid_cents: number; due_cents: number; status: string; link_expired: boolean; offered: Array<{ code: string; chain: string; symbol: string }>; quote: Quote | null; proposal_token: string | null }
/** The crypto payment page: the invoice, then the exact amount, address and network to send, with copy buttons and a QR
 *  code, refreshed every 20 seconds while a payment is on its way. `qr` is the address code's rows ('1' dark). */
export function payDoc(v: PayView, token: string, qr: string[] | null, test: boolean): ViewDoc {
  const q = v.quote, back = v.proposal_token ? `/proposal/${v.proposal_token}` : `/account/projects/${v.project_id}`;
  const rows: Array<[string, string]> = [['Invoice', v.number], ['For', v.label], ['Project', `${v.project} ${v.project_name}`], ['Amount', money(v.subtotal_cents, v.currency)],
    ...(v.tax_cents > 0 ? [['HST', money(v.tax_cents, v.currency)] as [string, string]] : []), ['Total', money(v.total_cents, v.currency)],
    ...(v.paid_cents > 0 && v.status !== 'paid' ? [['Already paid', money(v.paid_cents, v.currency)] as [string, string], ['Still due', money(v.due_cents, v.currency)] as [string, string]] : [])];
  const b: Block[] = [{ t: 'kv', rows }];
  const live = !!q && ['open', 'seen'].includes(q.status) && v.status === 'open';
  const fresh = !q || ['expired', 'underpaid', 'lapsed'].includes(q.status);
  const doc = (title: string): ViewDoc => ({ title, path: `/pay/${token}`, blocks: b, ...(live ? { live: 20 } : {}) });
  if (v.status === 'paid') {
    b.push(card(note(`Paid: ${money(v.total_cents, v.currency)}. Thank you. Your receipt is on its way by email.`, 'ok'), ...(q?.status === 'overpaid' ? [{ t: 'p', text: 'We received more than the amount asked. We will be in touch about the extra.' } as Block] : []),
      { t: 'button', label: v.proposal_token ? 'Back to my proposal' : 'Back to my project', to: back }));
    return doc('Invoice paid');
  }
  if (v.status !== 'open') { b.push({ t: 'p', text: 'This invoice is no longer due.' }); return doc(`Pay invoice ${v.number}`); }
  if (v.link_expired) { b.push({ t: 'p', text: 'This payment link has expired. Open the invoice from your account for a fresh one.' }, { t: 'button', label: 'Your account', to: '/account', kind: 'quiet' }); return doc(`Pay invoice ${v.number}`); }
  if (live && q) {
    const seen = q.transfers.filter((t) => t.status === 'seen').map((t) => t.confirmations);
    const inner: Block[] = [{ t: 'h2', text: `Send ${q.amount} ${q.symbol} on ${chainName(q.chain)}` },
      q.status === 'seen' ? note(`We see your transfer. It is confirming on the network: ${Math.min(...seen, q.confirmations)} of ${q.confirmations} confirmations. This page updates by itself.`, 'ok')
        : { t: 'p', text: `Send exactly this amount${q.derived ? '' : ': its last digits tell us the payment is yours'}. The amount is held until ${time(q.expires_at)}.` },
      ...(qr ? [{ t: 'qr', rows: qr, alt: `QR code of the ${chainName(q.chain)} address` } as Block] : []),
      { t: 'h3', text: 'Amount' }, { t: 'code', text: `${q.amount}`, copy: true }, { t: 'quiet', text: q.symbol },
      { t: 'h3', text: `To this ${chainName(q.chain)} address${q.derived ? ' (yours alone for this invoice)' : ''}` }, { t: 'code', text: q.address, copy: true },
      { t: 'h3', text: 'Network' }, { t: 'p', text: `${chainName(q.chain)}. Only send ${q.symbol} on this network: a transfer on another network can be lost.` },
      ...(q.rate_source !== 'peg' ? [{ t: 'kv', rows: [['Rate held', `1 ${q.symbol} = ${money(Math.round(Number(q.rate) * 100), q.currency)}`]] } as Block] : [])];
    if (q.transfers.length) inner.push({ t: 'list', items: q.transfers.map((t): Item => {
      const u = txUrl(q.chain, t.tx_hash);
      return { id: t.tx_hash, title: `${t.amount} ${q.symbol}`, detail: t.status === 'confirmed' ? 'confirmed' : `${t.confirmations} of ${q.confirmations} confirmations`, ...(u ? { to: u, trailing: 'View' } : {}) };
    }) });
    inner.push({ t: 'quiet', text: 'Network fees are yours to pay on top: if your wallet or exchange takes its fee from the amount, send a little more so the full amount arrives. Send from a wallet or exchange account in your own name or your company\'s.' });
    if (test) inner.push({ t: 'quiet', text: 'Test mode: no real chain is read.' }, { t: 'button', label: 'Send it (test)', kind: 'quiet', act: act('test', 'Send it (test)', { params: { step: 'send' } }) },
      { t: 'button', label: 'Confirm it (test)', kind: 'quiet', act: act('test', 'Confirm it (test)', { params: { step: 'confirm' } }) });
    b.push(card(...inner));
  }
  if (q?.status === 'underpaid') b.push(note(`We received ${q.received} ${q.symbol}, less than the ${q.amount} asked, and credited it. ${money(v.due_cents, v.currency)} is still due: pick a coin below for the amount of the rest.`, 'warn'));
  if (q?.status === 'expired') b.push(note('The amount we held has expired. If you already sent it, it still reaches us: wait here and it shows. Otherwise pick a coin for a fresh amount.'));
  if (!v.offered.length) b.push(note('Crypto payments are being set up. Reply to your email from us and we send you the details.', 'warn'));
  else if (fresh || q?.status === 'open') {
    b.push({ t: 'h2', text: q?.status === 'open' ? 'Pay with another coin' : 'Pick a coin' },
      { t: 'quiet', text: `Stablecoins are priced one to one with the US dollar${v.currency === 'usd' ? '' : ', converted to your invoice currency at today\'s rate'}. Other coins are priced at the market rate, held for the time shown.` });
    for (const c of v.offered) { const label = `${c.symbol} on ${chainName(c.chain)}`; b.push({ t: 'button', kind: c.code === q?.asset_code ? 'primary' : 'quiet', label: c.code === q?.asset_code && q?.status === 'open' ? `Fresh amount: ${label}` : label, act: act('coin', label, { params: { asset: c.code } }) }); }
  }
  return doc(`Pay invoice ${v.number}`);
}

export interface Proposal {
  number: string; project_name: string; status: string; live: boolean; currency: string; summary: string | null; weeks: number | null; deposit_pct: number; subtotal_cents: number; tax_cents: number; total_cents: number
  expires_at: string | null; lines: Array<{ name: string; detail: string | null; qty: number; unit_cents: number; amount_cents: number }>; milestones: Array<{ title: string; week: number }>; client: { name: string }; sow: Record<string, string> | null
  project: { id: string; status: string; signed: boolean; deposit: { id: string; number: string; status: string; total_cents: number; currency: string } | null; document_id: string | null } | null
}
export type SowBlock = { t: string; text: string };
/** Read the proposal, accept and sign the statement of work, pay the deposit: the page's three steps. */
export function proposalDoc(v: Proposal | null, token: string, sow: { blocks: SowBlock[]; contentSha256: string } | null, consent: string): ViewDoc {
  const path = `/proposal/${token}`;
  if (!v) return { title: 'This link has no proposal', path, blocks: [{ t: 'p', text: 'The link may be incomplete. Open it again from your proposal email, or sign in to your account.' }, { t: 'button', label: 'Sign in to your account', to: '/account/sign-in', kind: 'quiet' }] };
  const accepted = v.status === 'accepted', signed = !!v.project?.signed, dep = v.project?.deposit ?? null;
  const step = !accepted && !v.live ? 'closed' : !signed ? 'sign' : dep && dep.status === 'open' ? 'pay' : 'done';
  const b: Block[] = [{ t: 'quiet', text: `Reference ${v.number}` },
    { t: 'badges', items: ([['1. Accept and sign', 'sign'], ['2. Pay the deposit', 'pay'], ['3. Work starts', 'done']] as const).map(([text, s], i, all) => ({ text, ...(step === s ? { tone: 'accent' as const } : i < all.findIndex((x) => x[1] === step) ? { tone: 'ok' as const } : {}) })) }];
  if (step === 'closed') b.push(note(`${v.status === 'withdrawn' ? 'This proposal was withdrawn.' : 'This proposal is no longer open.'} Reply to the proposal email and we send you a fresh one.`));
  b.push({ t: 'h2', text: 'What we will do' }, ...(v.summary ? [{ t: 'p', text: v.summary } as Block] : []),
    { t: 'list', items: v.lines.map((l, i) => ({ id: String(i), title: l.name, detail: [l.detail, `Qty ${l.qty}`].filter(Boolean).join(' · '), trailing: money(l.amount_cents, v.currency) })) },
    { t: 'kv', rows: [['Project price', money(v.subtotal_cents, v.currency)], ...(v.tax_cents > 0 ? [['HST', money(v.tax_cents, v.currency)] as [string, string]] : []), ['Total', money(v.total_cents, v.currency)]] },
    { t: 'quiet', text: `Deposit to start: ${v.deposit_pct} percent of the project price${v.tax_cents > 0 ? ', with its HST' : ''}. The rest is invoiced on delivery.${v.expires_at && !accepted ? ` Open until ${longDate(v.expires_at)}.` : ''}` });
  if (v.milestones.length) b.push({ t: 'h3', text: 'Milestones' }, { t: 'list', items: v.milestones.map((m, i) => ({ id: String(i), title: `Week ${m.week}: ${m.title}` })) });
  if (sow && step !== 'closed') {
    b.push({ t: 'h2', text: 'Statement of work' }, card(...sow.blocks.map((x): Block => x.t === 'title' ? { t: 'h2', text: x.text } : x.t === 'h' ? { t: 'h3', text: x.text } : { t: 'p', text: x.t === 'li' ? `• ${x.text}` : x.text })));
    if (step === 'sign') b.push({ t: 'form', id: 'sign', fields: [
      { id: 'signed_name', kind: 'text', label: `Type your full name to sign: ${v.client.name}`, required: true },
      { id: 'terms', kind: 'switch', label: 'I accept this proposal, the statement of work above and the TokenRocket terms.', value: false },
      { id: 'consent', kind: 'switch', label: consent, value: false }], submit: act('sign', accepted ? 'Sign the statement of work' : 'Accept and sign', { params: { content_sha256: sow.contentSha256 } }) },
      { t: 'button', label: 'Read the TokenRocket terms', to: '/terms', kind: 'quiet' });
    if (signed) b.push(note(`Signed. ${v.project?.document_id ? 'Your certified copy is in your account under Documents.' : 'Your certified copy is being made and appears in your account in a minute.'}`, 'ok'));
  }
  if (step === 'pay' && dep) b.push(card({ t: 'h2', text: `Pay the deposit: ${money(dep.total_cents, dep.currency)}` },
    { t: 'p', text: 'Pay in crypto, straight to our wallet. You pick the coin and network on the next page and see the exact amount and address.' },
    { t: 'button', label: `Pay ${money(dep.total_cents, dep.currency)} in crypto`, act: act('pay', 'Pay the deposit', { params: { invoice_id: dep.id } }) },
    { t: 'quiet', text: 'Work starts once the deposit is confirmed on the network.' }));
  if (step === 'done' && v.project) b.push(card({ t: 'h2', text: 'You are booked' },
    { t: 'p', text: `Thank you. ${dep ? 'Your deposit is paid and the' : 'The'} work on ${v.project_name} starts now. Follow every milestone, invoice and message in your client account.` },
    { t: 'button', label: 'Open my project', to: `/account/projects/${v.project.id}` }));
  b.push({ t: 'quiet', text: 'Nothing in this proposal is financial, investment or legal advice, and no part of it depends on a token price, listing or return.' });
  return { title: `Proposal for ${v.project_name}`, path, blocks: b };
}

// ---------------------------------------------------------------- investor portal (kit investor words)
export interface InvItem { id: string; title: string; version: number; file_kind: 'pdf' | 'link'; updated_on: string; size_bytes?: number | null; archived?: boolean }
export interface InvLibrary { kinds: Array<{ key: string; label: string; items: InvItem[] }> }
export interface InvMe { id: string; name: string; email: string; unread: number; notices: Array<{ item: string; version: number; title: string; at: string; read: boolean }> }
export interface Feed { id: string; title: string; date: string | null; points: string[] }
const size = (n: number | null | undefined) => (!n ? '' : n >= 1024 * 1024 ? `, ${(n / 1024 / 1024).toFixed(1)} MB` : `, ${Math.max(1, Math.round(n / 1024))} KB`);
function docRows(lib: InvLibrary, limit = Infinity): Block[] {
  const kinds = lib.kinds.map((k) => ({ ...k, items: k.items.filter((i) => !i.archived) })).filter((k) => k.items.length);
  if (!kinds.length) return [{ t: 'quiet', text: 'The documents are being prepared. Each one is emailed to you as it is added.' }];
  const out: Block[] = [];
  let left = limit;
  for (const k of kinds) {
    if (left <= 0) break;
    const items = k.items.slice(0, left);
    left -= items.length;
    out.push({ t: 'h3', text: k.label }, ...items.map((i) => card({ t: 'p', text: i.title }, { t: 'quiet', text: `Version ${i.version}, updated ${longDate(i.updated_on)}${size(i.size_bytes)}` },
      { t: 'button', label: i.file_kind === 'link' ? 'Open deck' : 'Open PDF', act: act('open', 'Open', { params: { item: i.id } }) })));
  }
  return out;
}
function feedBlocks(business: string, feed: Feed[], compact: boolean): Block[] {
  if (!feed.length) return [{ t: 'h2', text: `What's new at ${business}` }, { t: 'quiet', text: 'The first release notes appear here as they are written.' }];
  return [{ t: 'h2', text: `What's new at ${business}` }, ...(compact ? [] : [{ t: 'quiet', text: `What each release of the ${business} platform added, in plain words, newest first.` } as Block]),
    ...feed.map((f) => card({ t: 'h3', text: f.title }, { t: 'quiet', text: f.date ? longDate(f.date) : 'built, going live soon' }, ...f.points.slice(0, compact ? 3 : undefined).map((p): Block => ({ t: 'p', text: `• ${p}` })))),
    ...(compact ? [{ t: 'button', label: 'Every update', to: '/investor/updates', kind: 'quiet' } as Block] : [])];
}
export const investorHomeDoc = (business: string, me: InvMe, lib: InvLibrary, feed: Feed[]): ViewDoc => ({ title: `Hello ${me.name.split(/\s+/)[0]}`, path: '/investor', blocks: [
  { t: 'p', text: `Your ${business} documents and what each release added.` }, { t: 'h2', text: 'Latest documents' }, ...docRows(lib, 4), { t: 'button', label: 'Every document', to: '/investor/documents', kind: 'quiet' },
  ...feedBlocks(business, feed.slice(0, 3), true), { t: 'button', label: 'Sign out', kind: 'quiet', act: act('sign_out', 'Sign out', { confirm: 'Sign out of the investor portal on this phone?' }) }] });
export const investorDocsDoc = (lib: InvLibrary): ViewDoc => ({ title: 'Documents', path: '/investor/documents', blocks: [
  { t: 'p', text: 'The business plan, the financial forecast, the pitch deck and the feature decks, at their latest version. A PDF opens through a private link that works for 5 minutes.' }, ...docRows(lib)] });
export const investorUpdatesDoc = (business: string, me: InvMe, feed: Feed[]): ViewDoc => ({ title: 'Updates', path: '/investor/updates', blocks: [
  ...(me.notices.length ? [{ t: 'h2', text: 'Document notices' } as Block, ...me.notices.map((n) => card({ t: 'p', text: `${n.read ? '' : 'New: '}${n.title}, version ${n.version}` }, { t: 'quiet', text: longDate(n.at) },
    { t: 'button', label: 'Open', kind: 'quiet', act: act('open', 'Open', { params: { item: n.item } }) }))] : []),
  ...feedBlocks(business, feed, false)] });
