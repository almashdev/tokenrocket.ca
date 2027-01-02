// The client portal, the investor portal and the emailed-link pages as view documents (REQ-094). Pure: each function takes
// the data the website page reads (the same database call) and returns a ViewDoc with the page's own words, in its order.
// No server imports, so node tests run it (account-build.test.ts).
import { stop } from '@almash/kit/time';
import type { Act, Block, Item, ViewDoc } from '@almash/kit/native-app/view';
import { longDate, money } from '../../lib/money.ts';
import { COUNTRY_CHOICES } from '../../lib/countries.ts';
import { signByLine } from '../../lib/start-by.ts';
import { shortWhen } from '../../lib/dates.ts';
import { chainName, txUrl } from '../../lib/crypto/chains.ts';
import { JOINED, JOIN_ASK, STATUS, UPDATE, WAITING_WORDS, invoiceLine, waitingUrl, type Waiting } from '../../features/account/words.ts';
import { changeText, figureText, numText, series, sourceText, type ProjectReports } from '../../features/account/reports.ts';
import { CASE } from '../../features/case-studies/words.ts';
import { EXPIRED, FEES, HELP, LINK_OVER, MOVED, NOT_DUE, WAITING, checkLine, networkWarning, overLine, quoteLink, quoteStatus, rateLine, renew, underLine, type Extra, type PayQuote } from '../../features/pay/words.ts';
import { BACK, extraLine, moneyRows, owedRows, seenLine, type Money, type Owed, type Seen } from '../../features/pay/owed.ts';
import { clientCodeLine, type ClientCode } from '../../features/discounts/words.ts';
import { ASK, changePrice, depositLeft, shutWords, SOW_DOCS } from '../../features/proposal/words.ts';
import { FILE_MAX, FILE_TYPES, fileFacts, filesNote, type FilesNote, type ProjectFile } from '../../features/projects/files.ts';
import { owedBlocks } from '@almash/kit/payments/owed';

const act = (a: string, label: string, o: Omit<Act, 'act' | 'label'> = {}): Act => ({ act: a, label, ...o });
const note = (text: string, tone: 'ok' | 'warn' | 'bad' | 'accent' = 'accent'): Block => ({ t: 'note', tone, text });
const card = (...blocks: Block[]): Block => ({ t: 'card', blocks });
/** Money, papers, messages and links with a key: on the page, never in the copy the app keeps for no signal (apps/tokenrocket-native/src/kept.ts). */
const LIVE: object = { live_only: true };
const live = (b: Block): Block => ({ ...b, ...LIVE });
/** Updates that name an amount or a transaction. */
const WITH_MONEY = new Set(['proposal_updated', 'payment_reminder', 'crypto_awaiting', 'crypto_underpaid', 'invoice_credited', 'project_price_changed', 'referral_reward_owed', 'refund_issued']);
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Toronto', timeZoneName: 'short' });
const withNumber = (text: string, n: unknown) => (n && !text.includes(String(n)) ? `${text} (${String(n)})` : text);
/** Still to pay: the kit's blocks. A row with a page opens it (sign first); the others press the pay act, which makes a fresh pay link. */
const owedDocs = (list: readonly Owed[] | undefined, named = false): Block[] => owedBlocks(owedRows(list ?? [], named), { money, day: longDate, to: (r) => r.href ?? `pay:${r.key}` })
  .map((b) => (b.t !== 'panel' ? b : { ...b, blocks: b.blocks.map((x): Block => (x.t === 'button' && x.to?.startsWith('pay:') ? { t: 'button', label: x.label, kind: 'primary', act: act('pay', x.label, { params: { invoice_id: x.to.slice(4) } }) } : x)) }));
const updateText = (u: { code: string; vars: Record<string, unknown> }) => UPDATE[u.code]?.(u.vars) ?? 'An update on your project.';

// ---------------------------------------------------------------- client portal
export interface Check { code: string; severity: string; message: string; fix: string }
/** The account frame's notices (client_checks): each with its fix. */
export const checkBlocks = (checks: Check[]): Block[] => checks.map((k) => card(note(k.message, k.severity === 'block' ? 'bad' : 'warn'), { t: 'button', label: 'Fix it now', to: k.fix, kind: 'quiet' }));
const FOOT: Block = { t: 'quiet', text: 'Questions? Write on your project page, or reply to any email from us.' };

export interface Me { id: string; name: string; email: string; company: string | null; country: string | null; second_name: string | null; second_email: string | null; terms_ok: boolean; terms_version: string; delete_asked_at: string | null }
export interface Home {
  codes?: ClientCode[]
  projects: Array<{ id: string; number: string; project_name: string; status: string; currency: string; next: { title: string; due_on: string | null; status: string } | null; open_cents: number; to_answer: number
    done: number; milestones: number; waiting: Waiting[]; report: { week_start: string; published_at: string; summary: string } | null; message: { author: string; from: string | null; body: string; at: string } | null }>;
  proposals: Array<{ number: string; project_name: string; expires_at: string; token: string; total_cents: number; currency: string }>;
  invoices: Array<{ id: string; number: string; label: string; status: string; total_cents: number; paid_cents: number; currency: string; due_on: string; project_id: string | null; overdue: boolean }>;
  updates: Array<{ code: string; at: string; vars: Record<string, unknown> }>;
  owed?: Owed[];
}
export function homeDoc(c: Me, h: Home, checks: Check[]): ViewDoc {
  if (!c.terms_ok) return { title: 'Our terms have changed', path: '/account', blocks: [...checkBlocks(checks), card(
    { t: 'p', text: `We updated the TokenRocket terms (version ${c.terms_version}). Read them, then accept them to open your account. Your signed statements of work stay as they were signed.` },
    { t: 'button', label: 'Read the terms', to: '/terms', kind: 'quiet' },
    { t: 'button', label: 'I accept the updated terms', act: act('terms', 'I accept the updated terms') })] };
  const waiting = h.projects.flatMap((p) => p.waiting.map((w) => ({ p, w })));
  const blocks: Block[] = [...checkBlocks(checks), ...owedDocs(h.owed, h.projects.length > 1).map(live)];
  if (waiting.length) blocks.push(live({ t: 'list', title: 'Waiting for you', items: waiting.map(({ p, w }, i) => ({ id: String(i), title: `${WAITING_WORDS[w.kind] ?? 'Answer'}: ${w.title}`, detail: p.project_name, trailing: 'Open', to: waitingUrl(w, p.id).split('#')[0]! })) }));
  if (h.proposals.length) blocks.push(live({ t: 'list', title: 'Proposals waiting for you', items: h.proposals.map((p) => ({ id: p.token, title: `${p.number} ${p.project_name}`, detail: `${money(p.total_cents, p.currency)}, open until ${longDate(p.expires_at)}`, trailing: 'Open', to: `/proposal/${p.token}` })) }));
  blocks.push({ t: 'h2', text: 'Your projects' });
  if (h.projects.length) for (const p of h.projects) blocks.push({ t: 'card', to: `/account/projects/${p.id}`, blocks: [
    { t: 'h3', text: p.project_name }, { t: 'quiet', text: `${p.number} · ${STATUS[p.status] ?? p.status}` },
    ...(p.milestones ? [{ t: 'bars', max: p.milestones, items: [{ label: 'Milestones', value: p.done, text: `${p.done} of ${p.milestones} done` }] } as Block] : []),
    ...(p.next ? [{ t: 'p', text: `Next: ${p.next.title}${p.next.due_on ? `, ${longDate(p.next.due_on)}` : ''}` } as Block] : []),
    ...(p.report ? [{ t: 'quiet', text: `Latest results: week of ${longDate(p.report.week_start)}` } as Block] : []),
    ...(p.message ? [live({ t: 'quiet', text: `${p.message.author === 'client' ? 'You' : p.message.from ?? 'The team'}: ${p.message.body}` })] : []),
  ] });
  else blocks.push({ t: 'quiet', text: 'Your projects appear here once you accept a proposal.' });
  const own = h.invoices.filter((i) => !i.project_id);   // invoices without a project: their PDF is here
  if (own.length) blocks.push({ t: 'h2', text: 'Your invoices' }, ...own.map((i) => live(card({ t: 'h3', text: `${i.number} ${i.label}` }, { t: 'quiet', text: `${money(i.total_cents, i.currency)}, ${i.status === 'paid' ? 'paid' : `due ${longDate(i.due_on)}`}` },
    { t: 'button', label: 'PDF', act: act('file', 'PDF', { params: { kind: 'invoice', id: i.id } }), kind: 'quiet' }))));
  if (h.invoices.length) blocks.push(live({ t: 'button', label: 'Statement of account (PDF)', act: act('file', 'Statement', { params: { kind: 'statement' } }), kind: 'quiet' }));
  if (h.codes?.length) blocks.push(live({ t: 'h2', text: 'Your discount codes' }), ...h.codes.map((c) => live(card({ t: 'code', text: c.code, copy: true }, { t: 'quiet', text: clientCodeLine(c) }))));
  blocks.push({ t: 'list', title: 'Latest updates', items: h.updates.slice(0, 5).map((u, i) => ({ id: String(i), title: updateText(u), detail: longDate(u.at), ...(WITH_MONEY.has(u.code) ? LIVE : {}) })), empty: 'Nothing yet.' },
    { t: 'button', label: 'See every update', to: '/account/updates', kind: 'quiet' }, { t: 'button', label: 'Client guide', to: '/guide', kind: 'quiet' }, FOOT);
  return { title: `Hello ${c.name.split(/\s+/)[0]}`, path: '/account', blocks };
}

export interface Project {
  id: string; number: string; project_name: string; status: string; currency: string; starts_on: string | null; signed_at: string | null; lead: string | null;
  proposal: { summary: string | null; lines: Array<{ name: string; detail: string | null; qty: number; amount_cents: number }>; discount_cents?: number; discount_code?: string | null; subtotal_cents: number; tax_cents: number; total_cents: number; token: string | null };
  milestones: Array<{ id: string; title: string; due_on: string | null; status: string; note: string | null; needs_approval: boolean; done_at: string | null }>;
  invoices: Array<{ id: string; number: string; kind: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; issued_at: string }>;
  changes: Array<{ id: string; body: string; status: string; amount_cents: number | null; weeks: number | null; answer: string | null; answer_by?: string | null; asked_by: string; created_at: string }>;
  messages: Array<{ author: string; from: string | null; body: string; at: string }>;
  documents: Array<{ id: string; kind: string; filename: string | null; created_at: string }>;
  files?: ProjectFile[]; files_note?: FilesNote;
  report: { week_start: string; published_at: string; summary: string } | null; case_study: { status: string; token: string; title: string } | null;
  owed?: Owed[]; money?: Money;
}
const MS: Record<string, string> = { open: 'Planned', review: 'Waiting for your approval', done: 'Done' };
const changeLine = (s: Project['changes'][number], cur: string) => s.status === 'asked' ? 'We are pricing it.' : s.status === 'quoted' ? `Priced: ${changePrice(s.amount_cents, cur)}${s.weeks ? `, ${s.weeks} week(s) more` : ''}.${s.answer_by ? ` Answer by ${longDate(s.answer_by)}.` : ''}`
  : s.status === 'expired' ? 'The price closed with no answer. Still want it? Write to us below.' : s.status === 'accepted' ? `Accepted: ${changePrice(s.amount_cents, cur)}.` : s.status === 'declined' ? 'Declined.' : 'Withdrawn.';
export function projectDoc(p: Project, walletOn: boolean): ViewDoc {
  const open = !['closed', 'cancelled'].includes(p.status);
  const b: Block[] = [{ t: 'button', label: 'Projects', to: '/account', kind: 'quiet' },
    { t: 'p', text: `${p.number} · ${STATUS[p.status] ?? p.status}${p.lead ? ` · Your lead: ${p.lead}` : ''}${p.starts_on ? ` · Started ${longDate(p.starts_on)}` : ''}` }];
  /** Everything added since `from` is only for a page that came from the site. */
  const liveFrom = (from: number) => { for (let i = from; i < b.length; i++) b[i] = live(b[i]!); };
  let mark = b.length;
  b.push(...owedDocs(p.owed));
  if (p.proposal.token) b.push(card(note('Next: sign the statement of work and pay the deposit.', 'warn'), { t: 'button', label: 'Sign and pay', to: `/proposal/${p.proposal.token}` }));
  if (p.case_study) b.push(p.case_study.status === 'sent' ? card(note('We wrote a case study about this project. Nothing is published without your approval.', 'warn'), { t: 'button', label: 'Read it and answer', to: `/approve/${p.case_study.token}` })
    : { t: 'button', label: 'Your case study: see it or withdraw it', to: `/approve/${p.case_study.token}`, kind: 'quiet' });
  liveFrom(mark);
  if (p.report) b.push({ t: 'h2', text: 'Results' }, card({ t: 'quiet', text: `Week of ${longDate(p.report.week_start)}` }, { t: 'p', text: p.report.summary }, { t: 'button', label: 'Open the results', to: `/account/projects/${p.id}/reports` }));
  b.push({ t: 'h2', text: 'Milestones' }, { t: 'button', label: 'Add the dates to my calendar', act: act('file', 'Add the dates to my calendar', { params: { kind: 'calendar', id: p.id } }), kind: 'quiet' });
  if (walletOn) b.push({ t: 'button', label: 'Add to Apple Wallet', act: act('file', 'Add to Apple Wallet', { params: { kind: 'wallet', id: p.id } }), kind: 'quiet' });
  if (p.milestones.length) for (const m of p.milestones) {
    const inner: Block[] = [{ t: 'h3', text: m.title }, { t: 'quiet', text: `${MS[m.status] ?? m.status}${m.due_on ? ` · ${longDate(m.due_on)}` : ''}` }, ...(m.note ? [{ t: 'p', text: m.note } as Block] : [])];
    if (m.status === 'review') inner.push({ t: 'button', label: 'Approve', act: act('milestone_answer', 'Approve', { params: { id: m.id, approve: true } }) },
      { t: 'form', id: `chg-${m.id}`, fields: [{ id: 'body', kind: 'long', label: 'What should we change?', required: true }], submit: act('milestone_answer', 'Ask for changes', { kind: 'quiet', params: { id: m.id, approve: false } }) });
    b.push(card(...inner));
  } else b.push({ t: 'quiet', text: 'Your lead adds the milestones and their dates here.' });

  mark = b.length;
  if (p.money) b.push({ t: 'h2', text: 'The money' }, { t: 'kv', rows: moneyRows(p.money, p.owed ?? [], p.currency) }, ...(p.money.back_cents > 0 ? [{ t: 'quiet', text: BACK } as Block] : []), ...p.money.extras.map((x): Block => ({ t: 'quiet', text: extraLine(x) })));
  b.push({ t: 'h2', text: 'Invoices' });
  if (p.invoices.length) for (const i of p.invoices) b.push(card({ t: 'p', text: `${i.number} ${i.label}: ${money(i.total_cents, p.currency)} · ${invoiceLine(i, p.status, p.currency)}` },
    { t: 'button', label: 'PDF', act: act('file', 'PDF', { params: { kind: 'invoice', id: i.id } }), kind: 'quiet' }));
  else b.push({ t: 'quiet', text: 'No invoices yet.' });

  b.push({ t: 'h2', text: 'Documents' });
  if (p.documents.length) for (const d of p.documents) b.push({ t: 'button', kind: 'quiet', label: `${SOW_DOCS[d.kind] ?? d.filename ?? 'Document'}, ${longDate(d.created_at)}`, act: act('file', 'Open', { params: { kind: 'document', id: d.id } }) });
  else b.push({ t: 'quiet', text: p.signed_at ? 'Your certified copy is being made. It appears here in a minute.' : 'Your signed statement of work appears here once you sign it.' });

  b.push({ t: 'h2', text: 'Your files' });
  for (const f of p.files ?? []) b.push({ t: 'button', kind: 'quiet', label: `${f.name} (${fileFacts(f)})`, act: act('file', 'Open', { params: { kind: 'file', id: f.id, name: f.name } }) });
  const kept = p.files_note ? filesNote(p.files_note, longDate) : '';
  if (kept) b.push({ t: 'quiet', text: kept });
  if (!['closed', 'cancelled'].includes(p.status)) b.push({ t: 'form', id: 'files', fields: [{ id: 'file', kind: 'file', label: 'Your file', accept: FILE_TYPES, maxBytes: FILE_MAX, required: true, hint: 'PDF, JPG or PNG, up to 20 MB. Only you and the people on your project can open it. Never send a private key or a seed phrase.' }], submit: act('add_file', 'Send the file') });
  else if (!p.files?.length && !p.files_note?.gone) b.push({ t: 'quiet', text: 'There are no files of yours on this project.' });

  b.push({ t: 'h2', text: 'Changes to the scope' });
  for (const s of p.changes) b.push(card({ t: 'p', text: s.body }, { t: 'quiet', text: changeLine(s, p.currency) }, ...(s.answer ? [{ t: 'p', text: s.answer } as Block] : []),
    ...(s.status === 'quoted' ? [{ t: 'button', label: 'Accept the change', act: act('change_answer', 'Accept the change', { params: { id: s.id, accept: true, amount_cents: s.amount_cents ?? 0 } }) } as Block,
      { t: 'button', label: 'Decline', kind: 'quiet', act: act('change_answer', 'Decline', { params: { id: s.id, accept: false } }) } as Block] : [])));
  if (open) b.push({ t: 'form', id: 'change', fields: [{ id: 'body', kind: 'long', label: 'Ask for a change: what should we add, drop or move?', required: true }], submit: act('change', 'Send the change', { kind: 'quiet' }) });

  b.push({ t: 'h2', text: 'Messages' }, { t: 'form', id: 'message', fields: [{ id: 'body', kind: 'long', label: 'Write to the team', required: true }], submit: act('message', 'Send message') });
  for (const m of p.messages) b.push(card({ t: 'quiet', text: `${m.author === 'client' ? 'You' : m.from ?? 'The team'}, ${longDate(m.at)}` }, { t: 'p', text: m.body }));

  b.push({ t: 'h2', text: 'What we agreed' }, ...(p.proposal.summary ? [{ t: 'p', text: p.proposal.summary } as Block] : []),
    { t: 'kv', rows: [...p.proposal.lines.map((l): [string, string] => [`${l.name}${l.qty > 1 ? ` x ${l.qty}` : ''}`, money(l.amount_cents, p.currency)]), ...discountRow(p.proposal, p.currency)] },
    { t: 'p', text: `Total when you accepted: ${money(p.proposal.total_cents, p.currency)}${p.proposal.tax_cents > 0 ? ' with HST' : ''}` });
  liveFrom(mark);
  b.push(FOOT);
  return { title: p.project_name, path: `/account/projects/${p.id}`, blocks: b };
}

/** The weekly results: the newest report, or the week asked, with the change since the last one and a bar for each week. */
export function reportsDoc(p: ProjectReports, week: string | null): ViewDoc {
  const at = Math.max(p.reports.findIndex((r) => r.week_start === week), 0), r = p.reports[at], here = `/account/projects/${p.id}/reports`;
  const b: Block[] = [{ t: 'button', label: p.number, to: `/account/projects/${p.id}`, kind: 'quiet' }];
  if (!r) return { title: 'Results', path: here, blocks: [...b, { t: 'quiet', text: 'No report yet. While the work is live, your lead publishes one each week. We email you when it is ready.' }] };
  b.push({ t: 'p', text: `Week of ${longDate(r.week_start)}. Published ${longDate(r.published_at)}.` }, ...r.corrections.map((x) => note(`Corrected ${longDate(x.at)}: ${x.note}`, 'warn')));
  for (const f of r.figures) {
    const line = series(p.reports, at, f), values = line.map((x) => Number(x.value));
    b.push(card({ t: 'stats', items: [{ label: f.label, value: numText(f.value), unit: f.unit }] }, { t: 'p', text: changeText(p.reports, at, f) },
      ...(line.length > 1 && Math.min(...values) >= 0 ? [{ t: 'bars', items: line.map((x, i) => ({ label: longDate(x.week).replace(/, \d{4}$/, ''), value: values[i]!, text: figureText({ value: x.value, unit: f.unit }) })) } as Block] : []),
      f.source_url ? { t: 'rich', quiet: true, parts: [{ text: 'Source: ' }, { text: sourceText(f), to: f.source_url }] } : { t: 'quiet', text: `Source: ${f.source_note}` }));
  }
  b.push({ t: 'h2', text: 'What happened' }, { t: 'p', text: r.summary }, { t: 'h2', text: 'What is next' }, { t: 'p', text: r.next_steps });
  if (p.reports.length > 1) b.push({ t: 'list', title: 'Every week', items: p.reports.map((x, i) => ({ id: x.id, title: `Week of ${longDate(x.week_start)}`, ...(i === at ? { badge: { text: 'open' } } : { to: `${here}?week=${x.week_start}` }) })) });
  return { title: `Results for ${p.project_name}`, path: here, blocks: b };
}

export interface CaseView { status: string; project: string; title: string; challenge: string; work: string; quote: string; quote_by: string; show_name: boolean; public_name: string; slug: string | null; sha256: string
  results: Array<{ label: string; value: string; unit: string; source_url: string | null; source_note: string | null; week_start: string }> }
/** The case study link: read it, change words, choose a name or none, approve or decline; later see it or withdraw it. */
export function caseDoc(v: CaseView | null, token: string): ViewDoc {
  const path = `/approve/${token}`;
  if (!v) return { title: 'This link does not work', path, blocks: [{ t: 'p', text: 'The link may be incomplete. Open it again from the email, or sign in to your account.' }, { t: 'button', label: 'Sign in to your account', to: '/account/sign-in', kind: 'quiet' }] };
  const results: Block = { t: 'kv', rows: v.results.map((f): [string, string] => [f.label, figureText(f)]) };
  if (v.status === 'sent') return { title: `A case study about ${v.project}`, path, blocks: [{ t: 'p', text: CASE.lead }, { t: 'h2', text: 'Results it shows' }, results, { t: 'quiet', text: CASE.figures },
    { t: 'form', id: 'approve', fields: [{ id: 'title', kind: 'text', label: 'Title', value: v.title, required: true }, { id: 'challenge', kind: 'long', label: 'The challenge', value: v.challenge, required: true }, { id: 'work', kind: 'long', label: 'What we did', value: v.work, required: true },
      { id: 'quote', kind: 'long', label: 'Your words (optional)', value: v.quote }, { id: 'show_name', kind: 'switch', label: CASE.named, value: v.show_name }, { id: 'public_name', kind: 'text', label: 'Name to show', value: v.public_name }, { id: 'quote_by', kind: 'text', label: 'Who said it (optional)', value: v.quote_by }],
      submit: act('approve', CASE.approve, { params: { sha256: v.sha256 } }) },
    { t: 'form', id: 'decline', fields: [{ id: 'note', kind: 'long', label: 'Why not? (optional)' }], submit: act('decline', CASE.decline, { kind: 'quiet' }) }] };
  const on = v.status === 'approved' || v.status === 'published';
  return { title: on ? 'You approved this case study' : 'This case study is not published', path, blocks: [{ t: 'p', text: CASE.state[v.status] ?? CASE.state.draft! },
    ...(on ? [{ t: 'h2', text: v.title }, { t: 'p', text: v.challenge }, { t: 'p', text: v.work }, results, ...(v.slug ? [{ t: 'button', label: 'See it on the site', to: `/case-studies/${v.slug}` } as Block] : []),
      { t: 'button', label: CASE.withdraw, kind: 'quiet', act: act('withdraw', CASE.withdraw, { confirm: 'Withdraw this case study? It leaves the site at once.' }) }] as Block[] : [])] };
}

export const updatesDoc = (updates: Home['updates']): ViewDoc => ({ title: 'Updates', path: '/account/updates', blocks: [{ t: 'list',
  items: updates.map((u, i) => ({ id: String(i), title: withNumber(updateText(u), u.vars.number), detail: longDate(u.at), ...(WITH_MONEY.has(u.code) ? LIVE : {}) })),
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
    { t: 'p', text: 'We delete your account and your personal details: your email address, phone, second contact, sign-in, phone alerts, choices and the files you sent us. We keep invoices, payments and signed statements of work, as the law requires. This cannot be undone.' }];
  if (d.blocker) del.push(note(d.blocker, 'warn'));
  else {
    if (d.sent_at) del.push(note(`We emailed a link to ${d.email} at ${stop(time(d.sent_at))} Open it to delete the account. It works once, for ${d.minutes} minutes.`, 'ok'));
    del.push({ t: 'form', id: 'delete', fields: [{ id: 'typed', kind: 'text', label: 'Type DELETE to confirm', required: true, hint: 'DELETE' }],
      submit: act('delete_begin', d.sent_at ? 'Email me a new link' : 'Email me the link to delete', { kind: 'danger' }) });
  }
  return { title: 'Profile', path: '/account/profile', blocks: [
    { t: 'h2', text: 'Your details' }, { t: 'p', text: `${c.name}, ${c.email}. To change the name or email on a signed statement of work, write to us on your project page.` },
    { t: 'form', id: 'profile', fields: [{ id: 'country', kind: 'select', label: 'Country', value: c.country ?? '', options: [{ value: '', label: 'Choose a country' }, ...COUNTRY_CHOICES] }, { id: 'company', kind: 'text', label: 'Company', value: c.company ?? '' }, { id: 'second_name', kind: 'text', label: 'Second contact name', value: c.second_name ?? '' },
      { id: 'second_email', kind: 'email', label: 'Second contact email', value: c.second_email ?? '' }], submit: act('profile', 'Save profile') },
    { t: 'h2', text: 'Sign out everywhere' }, { t: 'p', text: 'Lost a phone, or used a shared computer? This signs you out on every device, here too. You sign in again with a new emailed link.' },
    { t: 'button', label: 'Sign out on every device', kind: 'quiet', act: act('sign_out_all', 'Sign out on every device', { confirm: 'Sign out on every device, this one too?' }) },
    ...del] };
}
/** The emailed delete link's page: a button, so a mail scanner opening the link does not use it. */
export const deleteDoc = (): ViewDoc => ({ title: 'Delete your account', path: '/account/delete', blocks: [card(
  { t: 'p', text: 'Press the button to delete your TokenRocket client account now. You are signed out on every device. This cannot be undone.' },
  { t: 'button', label: 'Delete my account now', act: act('finish', 'Delete my account now', { kind: 'danger', confirm: 'Delete your TokenRocket account now? This cannot be undone.' }) })] });

export const joinDoc = (done: boolean): ViewDoc => ({ title: done ? 'Address confirmed' : 'Use this address too', path: '/account/join', blocks: [card({ t: 'p', text: done ? JOINED : JOIN_ASK },
  done ? { t: 'button', label: 'Sign in', to: '/account/sign-in' } : { t: 'button', label: 'Confirm this address', act: act('confirm', 'Confirm this address') })] });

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
    { id: 'body', kind: 'long', label: 'A few words (optional)' }, { id: 'show_name', kind: 'switch', label: 'You may show my first name with my review', value: false }, { id: 'show_company', kind: 'switch', label: 'You may show my company name with my review', value: false }], submit: act('submit', 'Send my review') },
  { t: 'quiet', text: 'We read every review. We publish only ones you wrote, and only after we check them.' }] };
}

export interface Req { number: string; status: string; project_name: string; stage: string | null; budget_band: string | null; timeline: string | null; chain: string | null; services: string[]; created_at: string; question?: string | null }
const REQ: Record<string, string> = { new: 'Received. A team member will reply by email.', reviewing: 'In review. We are preparing our reply.', proposal: 'A proposal has been sent. Check your email.', won: 'Accepted. Welcome aboard.', lost: 'Closed.', cancelled: 'Closed.' };
export function myRequestDoc(r: Req | null, label: (key: string, id: string | null) => string | null): ViewDoc {
  if (!r) return { title: 'This link has no request', blocks: [{ t: 'p', text: 'The link may be incomplete. Open it again from your confirmation email, or send a new enquiry.' }, { t: 'button', label: 'Send a new enquiry', to: '/contact', kind: 'quiet' }] };
  const rows: Array<[string, string | null]> = [['Reference', r.number], ['Project', r.project_name], ['Stage', label('form.stages', r.stage)], ['Budget range', label('form.budget_bands', r.budget_band)], ['Chain', r.chain], ['Timeline', r.timeline],
    ['Services', r.services.join(', ') || null], ['Sent', new Date(r.created_at).toLocaleDateString('en-CA', { dateStyle: 'long' })]];
  return { title: `Request ${r.number}`, blocks: [{ t: 'p', text: REQ[r.status] ?? 'Received.' },
    ...(r.question ? [card({ t: 'h2', text: 'We have a question' }, { t: 'p', text: r.question }, { t: 'form', id: 'answer', fields: [{ id: 'body', kind: 'long', label: 'Your answer', required: true }], submit: act('answer', 'Send my answer') })] : []), { t: 'kv', rows: rows.filter((x): x is [string, string] => !!x[1]) }, { t: 'quiet', text: 'Need to change something? Reply to your confirmation email.' }] };
}

export type Quote = PayQuote;
export interface PayView { number: string; label: string; kind: string; project: string | null; project_name: string | null; project_id: string | null; lines?: Array<{ label: string; cents: number }>; currency: string; subtotal_cents: number; tax_cents: number; total_cents: number
  paid_cents: number; due_cents: number; status: string; link_expired: boolean; offered: Array<{ code: string; chain: string; symbol: string }>; quote: Quote | null; proposal_token: string | null; moved?: string | null; extras?: Extra[] }
/** The crypto payment page: the invoice, then the exact amount, address and network to send, with copy buttons and a QR
 *  code, refreshed every 20 seconds while a payment is on its way. `qr` is the address code's rows ('1' dark). */
export function payDoc(v: PayView, token: string, qr: string[] | null, test: boolean): ViewDoc {
  const q = v.quote ? { ...v.quote, status: quoteStatus(v.quote) } : null, back = v.proposal_token ? `/proposal/${v.proposal_token}` : v.project_id ? `/account/projects/${v.project_id}` : '/account';
  const rows: Array<[string, string]> = [['Invoice', v.number], ['For', v.label], ...(v.project ? [['Project', `${v.project} ${v.project_name}`] as [string, string]] : (v.lines ?? []).map((l): [string, string] => [l.label, money(l.cents, v.currency)])), ['Amount', money(v.subtotal_cents, v.currency)],
    ...(v.tax_cents > 0 ? [['HST', money(v.tax_cents, v.currency)] as [string, string]] : []), ['Total', money(v.total_cents, v.currency)],
    ...(v.paid_cents > 0 && v.status !== 'paid' ? [['Already paid', money(v.paid_cents, v.currency)] as [string, string], ['Still due', money(v.due_cents, v.currency)] as [string, string]] : [])];
  const b: Block[] = [{ t: 'kv', rows }];
  const live = !!q && ['open', 'seen'].includes(q.status) && v.status === 'open';
  const fresh = !q || ['expired', 'underpaid', 'lapsed'].includes(q.status);
  const again = renew(v), go: Block = { t: 'button', label: v.proposal_token ? 'Back to my proposal' : v.project_id ? 'Back to my project' : 'Open my account', to: back };
  const doc = (title: string): ViewDoc => ({ title, path: `/pay/${token}`, blocks: b, ...(q && v.status === 'open' && WAITING.includes(q.status) ? { live: 20 } : {}) });
  if (v.status === 'paid') {
    b.push(card(note(v.total_cents > 0 ? `Paid: ${money(v.total_cents, v.currency)}. Thank you. Your receipt is in your email.` : 'The price went down, so nothing is due on this invoice.', 'ok'),
      ...(v.extras ?? []).map((x): Block => ({ t: 'p', text: overLine(x) })), go));
    return doc('Invoice paid');
  }
  if (v.status !== 'open') { b.push({ t: 'p', text: NOT_DUE }, go); return doc(`Pay invoice ${v.number}`); }
  if (v.link_expired) { b.push({ t: 'p', text: LINK_OVER }, go); return doc(`Pay invoice ${v.number}`); }
  if (live && q) {
    const uri = quoteLink(q);
    const seen = q.transfers.filter((t) => t.status === 'seen').map((t) => t.confirmations);
    const inner: Block[] = [{ t: 'h2', text: q.status === 'seen' ? 'Your transfer is on its way' : `Send ${q.amount} ${q.symbol} on ${chainName(q.chain)}` },
      q.status === 'seen' ? note(`We see your transfer. Do not send it again. It is confirming on the network: ${Math.min(...seen, q.confirmations)} of ${q.confirmations} confirmations. This page updates by itself.`, 'ok')
        : { t: 'p', text: `Send exactly this amount${q.derived ? '' : ': its last digits tell us the payment is yours'}. The amount is held until ${stop(time(q.expires_at))}` },
      ...(q.status === 'seen' ? [] : [note(networkWarning(q), 'warn'),
      ...(qr ? [{ t: 'qr', rows: qr, alt: `QR code for ${chainName(q.chain)}${q.chain === 'tron' ? ': the address' : ': the address and the exact amount'}` } as Block] : []),
      ...(uri ? [{ t: 'button', label: 'Open in my wallet', to: uri, kind: 'primary' } as Block] : []),
      { t: 'h3', text: 'Amount' }, { t: 'code', text: `${q.amount}`, copy: true }, { t: 'quiet', text: q.symbol },
      { t: 'h3', text: `To this ${chainName(q.chain)} address${q.derived ? ' (yours alone for this invoice)' : ''}` }, { t: 'code', text: q.address, copy: true },
      { t: 'h3', text: 'Network' }, { t: 'p', text: chainName(q.chain) },
      ...(q.rate_source !== 'peg' ? [{ t: 'kv', rows: [['Rate held', rateLine(q)]] } as Block] : [])] as Block[])];
    if (q.transfers.length) inner.push({ t: 'list', items: q.transfers.map((t): Item => {
      const u = txUrl(q.chain, t.tx_hash);
      return { id: t.tx_hash, title: `${t.amount} ${q.symbol}`, detail: t.status === 'confirmed' ? 'confirmed' : `${t.confirmations} of ${q.confirmations} confirmations`, ...(u ? { to: u, trailing: 'View' } : {}) };
    }) });
    if (q.status !== 'seen') inner.push({ t: 'p', text: checkLine(q) }, { t: 'quiet', text: FEES });
    if (test) inner.push({ t: 'quiet', text: 'Test mode: no real chain is read.' }, { t: 'button', label: 'Send it (test)', kind: 'quiet', act: act('test', 'Send it (test)', { params: { step: 'send' } }) },
      { t: 'button', label: 'Confirm it (test)', kind: 'quiet', act: act('test', 'Confirm it (test)', { params: { step: 'confirm' } }) });
    b.push(card(...inner));
  }
  if (q?.status === 'underpaid') b.push(note(underLine(q, money(v.due_cents, v.currency)), 'warn'));
  if (q?.status === 'expired') b.push(note(EXPIRED));
  if (!q && again) b.push(note(MOVED));
  if (!v.offered.length) b.push(note('Crypto payments are being set up. Reply to your email from us and we send you the details.', 'warn'));
  else if (fresh || q?.status === 'open') {
    b.push({ t: 'h2', text: q?.status === 'open' ? 'Pay with another coin' : again ? 'Get the amount to send' : 'Pick a coin' },
      { t: 'quiet', text: `Stablecoins are priced one to one with the US dollar${v.currency === 'usd' ? '' : ', converted to your invoice currency at today\'s rate'}. Other coins are priced at the market rate, held for the time shown.` });
    if (again) b.push({ t: 'button', kind: 'primary', label: again.label, act: act('coin', again.label, { params: { asset: again.code } }) });
    for (const c of v.offered.filter((x) => x.code !== again?.code)) { const label = `${c.symbol} on ${chainName(c.chain)}`; b.push({ t: 'button', kind: c.code === q?.asset_code ? 'primary' : 'quiet', label: c.code === q?.asset_code && q?.status === 'open' ? `Fresh amount: ${label}` : label, act: act('coin', label, { params: { asset: c.code } }) }); }
  }
  b.push({ t: 'h3', text: HELP.title }, { t: 'quiet', text: HELP.lead }, { t: 'form', id: 'help', fields: [{ id: 'tx_hash', kind: 'text', label: HELP.tx }, { id: 'note', kind: 'long', label: HELP.note }], submit: act('help', HELP.send, { kind: 'quiet' }) });
  return doc(`Pay invoice ${v.number}`);
}

export interface Proposal {
  number: string; project_name: string; status: string; live: boolean; version?: number; currency: string; summary: string | null; weeks: number | null; deposit_pct: number; discount_cents?: number; discount_code?: string | null; subtotal_cents: number; tax_cents: number; total_cents: number
  expires_at: string | null; start_by?: string | null; launch_on?: string | null; lines: Array<{ name: string; detail: string | null; qty: number; unit_cents: number; amount_cents: number }>; milestones: Array<{ title: string; week: number }>; client: { name: string }; sow: Record<string, string> | null
  project: { id: string; status: string; signed: boolean; signed_outside?: { on: string } | null; deposit: { id: string; number: string; status: string; total_cents: number; paid_cents?: number; seen?: Seen | null; currency: string } | null; document_id: string | null } | null
  newer?: string | null; asked?: boolean
}
const discountRow = (p: { discount_cents?: number; discount_code?: string | null }, currency: string): Array<[string, string]> => (p.discount_code ? [[`Discount, code ${p.discount_code}`, `-${money(p.discount_cents, currency)}`]] : []);
export type SowBlock = { t: string; text: string };
/** Read the proposal, accept and sign the statement of work, pay the deposit: the page's three steps. */
export function proposalDoc(v: Proposal | null, token: string, sow: { blocks: SowBlock[]; contentSha256: string } | null, consent: string): ViewDoc {
  const path = `/proposal/${token}`;
  if (!v) return { title: 'This link has no proposal', path, blocks: [{ t: 'p', text: 'The link may be incomplete. Open it again from your proposal email, or sign in to your account.' }, { t: 'button', label: 'Sign in to your account', to: '/account/sign-in', kind: 'quiet' }] };
  const accepted = v.status === 'accepted', signed = !!v.project?.signed, dep = v.project?.deposit ?? null;
  const step = v.project?.status === 'cancelled' || (!accepted && !v.live) ? 'closed' : !signed ? 'sign' : dep && dep.status === 'open' ? 'pay' : 'done';
  const b: Block[] = [{ t: 'quiet', text: `Reference ${v.number}` },
    { t: 'badges', items: ([['1. Accept and sign', 'sign'], ['2. Pay the deposit', 'pay'], ['3. Work starts', 'done']] as const).map(([text, s], i, all) => ({ text, ...(step === s ? { tone: 'accent' as const } : i < all.findIndex((x) => x[1] === step) ? { tone: 'ok' as const } : {}) })) }];
  if (step === 'closed') {
    const w = shutWords(v);
    b.push(card(note(w.text, 'warn'), ...(w.ask ? [{ t: 'button', label: ASK, act: act('ask', ASK) } as Block] : []), ...(w.to ? [{ t: 'button', label: w.to.label, to: w.to.href, kind: v.newer ? 'primary' : 'quiet' } as Block] : [])));
  }
  const signBy = step === 'sign' ? signByLine(v) : null;
  if (signBy) b.push(note(signBy, 'warn'));
  if (step !== 'closed') b.push({ t: 'kv', rows: [['Total', v.sow?.total ?? money(v.total_cents, v.currency)], ['Deposit to start', v.sow?.deposit ?? `${v.deposit_pct} percent`], ...(v.weeks ? [['Length', `${v.weeks} weeks`] as [string, string]] : [])] });
  b.push({ t: 'h2', text: 'What we will do' }, ...(v.summary ? [{ t: 'p', text: v.summary } as Block] : []),
    { t: 'list', items: v.lines.map((l, i) => ({ id: String(i), title: l.name, detail: [l.detail, `Qty ${l.qty}`].filter(Boolean).join(' · '), trailing: money(l.amount_cents, v.currency) })) },
    { t: 'kv', rows: [...discountRow(v, v.currency), ['Project price', money(v.subtotal_cents, v.currency)], ...(v.tax_cents > 0 ? [['HST', money(v.tax_cents, v.currency)] as [string, string]] : []), ['Total', money(v.total_cents, v.currency)]] },
    { t: 'quiet', text: `Deposit to start: ${v.deposit_pct} percent of the project price${v.tax_cents > 0 ? ', with its HST' : ''}. The rest is invoiced on delivery.${v.expires_at && step === 'sign' && !accepted ? ` Open until ${longDate(v.expires_at)}.` : ''}` });
  if (step === 'sign' && !accepted) b.push(v.discount_code ? note(`The code ${v.discount_code} takes ${money(v.discount_cents, v.currency)} off.`, 'ok')
    : { t: 'form', id: 'code', fields: [{ id: 'code', kind: 'text', label: 'I have a discount code', required: true }], submit: act('code', 'Use the code', { kind: 'quiet' }) });
  if (v.milestones.length) b.push({ t: 'h3', text: 'Milestones' }, { t: 'list', items: v.milestones.map((m, i) => ({ id: String(i), title: `Week ${m.week}: ${m.title}` })) });
  if (sow && step !== 'closed') {
    b.push({ t: 'h2', text: 'Statement of work' }, card(...sow.blocks.map((x): Block => x.t === 'title' ? { t: 'h2', text: x.text } : x.t === 'h' ? { t: 'h3', text: x.text } : { t: 'p', text: x.t === 'li' ? `• ${x.text}` : x.text })));
    if (step === 'sign') b.push({ t: 'form', id: 'sign', fields: [
      { id: 'signed_name', kind: 'text', label: `Type your full name to sign: ${v.client.name}`, required: true },
      { id: 'terms', kind: 'switch', label: 'I accept this proposal, the statement of work above and the TokenRocket terms.', value: false },
      { id: 'consent', kind: 'switch', label: consent, value: false }], submit: act('sign', accepted ? 'Sign the statement of work' : 'Accept and sign', { params: { content_sha256: sow.contentSha256, ...(v.version ? { version: v.version } : {}) } }) },
      { t: 'button', label: 'Read the TokenRocket terms', to: '/terms', kind: 'quiet' });
    if (signed) b.push(note(v.project?.signed_outside ? `Signed another way on ${longDate(v.project.signed_outside.on)}. The signed copy is in your account under Documents.` : `Signed. ${v.project?.document_id ? 'Your certified copy is in your account under Documents.' : 'Your certified copy is being made and appears in your account in a minute.'}`, 'ok'));
  }
  if (step === 'pay' && dep) b.push(card({ t: 'h2', text: `Pay the deposit: ${money(depositLeft(dep), dep.currency)}` },
    ...((dep.paid_cents ?? 0) > 0 ? [{ t: 'quiet', text: `${money(dep.paid_cents, dep.currency)} of ${money(dep.total_cents, dep.currency)} is paid.` } as Block] : []),
    ...(dep.seen ? [note(seenLine(dep.seen), 'ok')] : [{ t: 'p', text: 'Pay in crypto, straight to our wallet. You pick the coin and network on the next page and see the exact amount and address.' },
    { t: 'button', label: `Pay ${money(depositLeft(dep), dep.currency)} in crypto`, act: act('pay', 'Pay the deposit', { params: { invoice_id: dep.id } }) }] as Block[]),
    { t: 'quiet', text: 'Work starts once the deposit is confirmed on the network.' }));
  if (step === 'done' && v.project) b.push(card({ t: 'h2', text: 'You are booked' },
    { t: 'p', text: `Thank you. ${dep ? 'Your deposit is paid and the' : 'The'} work on ${v.project_name} starts now. Follow every milestone, invoice and message in your client account.` },
    { t: 'button', label: 'Open my project', to: `/account/projects/${v.project.id}` }));
  b.push({ t: 'quiet', text: 'Nothing in this proposal is financial, investment or legal advice, and no part of it depends on a token price, listing or return.' });
  return { title: `Proposal for ${v.project_name}`, path, blocks: b };
}

/** The same page for staff, before or after it is sent: every button and form is written out as words, so nothing can be pressed or sent. */
export function proposalPreviewDoc(v: Proposal & { preview: string }, id: string, sow: { blocks: SowBlock[]; contentSha256: string } | null, consent: string): ViewDoc {
  const still = (b: Block): Block[] => b.t === 'card' ? [{ ...b, blocks: b.blocks.flatMap(still) }] : b.t === 'form' ? [...b.fields.map((f): Block => ({ t: 'quiet', text: f.label })), { t: 'quiet', text: `Button: ${b.submit.label}` }] : b.t === 'button' && b.act ? [{ t: 'quiet', text: `Button: ${b.label}` }] : [b];
  return { title: `Proposal for ${v.project_name}`, path: `/staff/proposals/${id}/preview`, blocks: [note(`${v.preview === 'draft' ? 'Preview: the client sees this page once you send the proposal.' : 'Preview: the client sees this page now.'} Nothing is sent or counted from here, and the buttons do not work.`, 'warn'),
    ...proposalDoc(v, '', sow, consent).blocks.flatMap(still), { t: 'button', label: 'Back to the proposal', to: `/staff/proposals/${id}`, kind: 'quiet' }] };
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
