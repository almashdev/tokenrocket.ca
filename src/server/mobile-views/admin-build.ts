// Admin pages as view documents (REQ-094), part 1: clients, money, content and team pages. Pure: every function takes
// the data the website page reads (same door call) and returns a ViewDoc. No imports from the app, so node tests run it.
import { NOT_SAME, SUGGEST, SURE, after, joinUrl, moving, sideLines, type Join, type Side } from '../../features/clients/join.ts';
import { INBOX_WORDS } from '../../features/inbox/audit.ts';
import { auditQuiet, auditWho, auditWords } from '@almash/kit/audit';
import type { Act, Block, Field, Item, PullAct, ViewDoc } from '@almash/kit/native-app/view';
import { greetingDay, type GreetingList } from '@almash/kit/greetings/model';
import { money } from '../../lib/money.ts';
import { roleName, secondRoles, type TeamRow } from '../../features/portal/menu.ts';
import { calendarMonth, monthStep } from '../../features/marketing/calendar.ts';
import { HOURS, kindName, KINDS as KINDS_OF_MAIL, peopleWord, reach, STATE, type Campaigns } from '../../features/marketing/model.ts';
import { chainName } from '../../lib/crypto/chains.ts';
import { dayMonth, shortWhen as when } from '../../lib/dates.ts';
import { FULL_PAGE, pageState, type PageRow } from '../../features/personal-page/admin.ts';
import type { Desk, Need } from '../../features/portal/needs.ts';
import { emailName, findSettings, MY_EMAILS, sectionsOf, type Field as Setting, type Filled, type SettingRow } from '../../features/portal/settings-model.ts';

export const KINDS: Array<[string, string]> = [['terms', 'Terms'], ['policy', 'Policy'], ['insurance', 'Insurance'], ['registration', 'Registration'], ['contract', 'Contract'], ['other', 'Other']];
export const CHAINS = ['bitcoin', 'ethereum', 'base', 'tron', 'solana'];
export const ROLES = ['admin', 'sales', 'delivery', 'finance'];
export const TIERS: Array<[string, string]> = [['urgent', 'Urgent'], ['normal', 'Alert'], ['digest', 'For the digest']];

export const txt = (id: string, label: string, value?: string | number | null, o: { required?: boolean; hint?: string } = {}): Field => ({ id, kind: 'text', label, value: value === null || value === undefined ? '' : String(value), ...o });
export const num = (id: string, label: string, value?: string | number | null, o: { required?: boolean; hint?: string } = {}): Field => ({ id, kind: 'number', label, value: value === null || value === undefined ? '' : String(value), ...o });
export const long = (id: string, label: string, value?: string | null, o: { required?: boolean; hint?: string } = {}): Field => ({ id, kind: 'long', label, value: value ?? '', ...o });
export const pick = (id: string, label: string, value: string, options: Array<[string, string]>, required = false): Field => ({ id, kind: 'select', label, value, required, options: options.map(([v, l]) => ({ value: v, label: l })) });
export const flag = (id: string, label: string, value: boolean): Field => ({ id, kind: 'switch', label, value });
/** A PDF from the phone, up to 20 MB (the server reads the type from the bytes, like the website's upload). */
export const pdfField = (label: string, required = true): Field => ({ id: 'file', kind: 'file', label, accept: 'application/pdf', maxBytes: 20 * 1024 * 1024, required });
export const act = (a: string, label: string, o: { confirm?: string; kind?: Act['kind']; params?: Act['params'] } = {}): Act => ({ act: a, label, ...o });
export const form = (id: string, fields: Field[], submit: Act): Block => ({ t: 'form', id, fields, submit });
export const list = (items: Item[], empty: string, title?: string): Block => ({ t: 'list', title, items, empty });
export const note = (text: string, tone: 'ok' | 'warn' | 'bad' | 'accent' = 'accent'): Block => ({ t: 'note', tone, text });
export const stats = (items: Array<[string, string | number, ('ok' | 'warn' | 'bad' | 'accent')?]>): Block => ({ t: 'stats', items: items.map(([label, value, tone]) => ({ label, value: String(value), tone })) });
export const has = (q: string | null | undefined, ...parts: Array<string | number | null | undefined>): boolean => !q || parts.some((p) => String(p ?? '').toLowerCase().includes(q.toLowerCase()));
const pct = (v: number | null | undefined) => (v === null || v === undefined ? '' : `${(Number(v) * 100).toFixed(1)}%`);
export const pos = (v: number | null | undefined) => (v === null || v === undefined ? '' : Number(v).toFixed(1));
export const usd = (c: number | null) => (c ? String(c / 100) : '');
export { when, money, chainName, pct };

// ---------------------------------------------------------------- hubs and overview
export const PAGES: Record<string, Array<[string, string, string]>> = {
  overview: [['/admin/settings', 'Settings', 'Everything an Admin may change without a deploy'], ['/admin/investors', 'Investors', 'Documents library and the people let into the investor portal'], ['/admin/academy', 'Academy setup', 'Pass mark, gate, lessons and quizzes'], ['/admin/deck', 'Investor deck', 'The slides and updates'], ['/admin/sow', 'Statement of work', 'The wording clients sign']],
  money: [['/admin/wallets', 'Wallets', 'Where clients pay, and which coins are offered'], ['/admin/prices', 'Prices', 'Packages and add-ons that proposals are written from']],
  content: [['/admin/seo', 'SEO', 'Search Console, index coverage, pages worth writing again'], ['/admin/seo/pages', 'Search pages', 'Chains, figures, prices and every programmatic page'], ['/admin/notes', 'Notes', 'The quiet blog: every note, and take one down'], ['/admin/greetings', 'Marketing email', 'Write one, its calendar, and the holiday greetings'], ['/admin/emails', 'Emails', 'The outbox'], ['/admin/redirects', 'Redirects', 'Old addresses that lead to a current page'], ['/admin/company-documents', 'Company documents', 'The company PDFs with their version history'], ['/admin/sow', 'Statement of work', 'The wording clients sign']],
  team: [['/admin/team', 'Team', 'People and roles'], ['/admin/pages', 'Personal pages', 'The public page of each person: take one down or give it the full page'], ['/admin/agents', 'Agents', 'One agent for every staff role: what each did, and its switch'], ['/admin/audit', 'Audit log', 'Who did what'], ['/admin/alerts', 'Alert rules', 'Which alerts are raised, how loud, and for whom']],
  health: [['/admin/health', 'Site health', 'Schema, email queue, browser errors'], ['/admin/self-healing', 'Self-healing', 'What the site fixed by itself and what it could not'], ['/admin/reply-channels', 'Reply channels', 'Each way customers write to us, and any message waiting too long for a reply'], ['/admin/lens', 'Lens', 'Where people click and get stuck, replays, heat maps and a live visitor\'s page'], ['/admin/stats', 'Results stats', 'Numbers shown on the home page, with their sources'], ['/admin/kpis', 'KPIs', 'Every person\'s week against the targets'], ['/admin/bug-reports', 'Bug reports', 'Reports from staff, to triage']]
};
const TITLE: Record<string, string> = { overview: 'Admin home', money: 'Money', content: 'Content', team: 'Team', health: 'Health' };
export interface Health { client_errors: Array<{ path: string; message: string; hits: number; last_at: string }>; bug_reports: Array<{ id: string; number: string; path: string | null; body: string; status: string; severity: string; at: string; by: string | null }>; outbox_queued: number; outbox_failed: number; email_jobs_pending: number; gsc: { status?: string } | null; schema: number }

export type Received = Desk & { aging: Array<{ currency: string; cents: number }>; received: Array<{ currency: string; month_cents: number | null; year_cents: number | null }>; last_close: string | null };
export function hubDoc(group: string, h: Health | null, setup: Array<{ label: string; why: string; href: string }> = [], home: { decide: Need[]; money: Received | null; heal?: { open: number; escalated: number; healed_7d: number } | null } | null = null): ViewDoc {
  const pages = PAGES[group] ?? [];
  const blocks: Block[] = [];
  if (home) {   // the website's Admin home: what only an Admin can decide first, then the money
    blocks.push(home.decide.length ? list(home.decide.map((x) => ({ id: x.href, title: `${x.count} ${x.label}`, to: x.href })), '', 'Needs your decision') : { t: 'quiet', text: 'Nothing waits for a decision.' });
    const m = home.money, owed = (cur: string) => (m?.aging ?? []).filter((a) => a.currency === cur).reduce((n, a) => n + a.cents, 0);
    if (m) blocks.push({ t: 'card', to: '/staff/money', blocks: [{ t: 'h3', text: 'Money' }, ...[...new Set([...m.received, ...m.aging].map((x) => x.currency))].map((cur): Block => { const r = m.received.find((x) => x.currency === cur), u = cur.toUpperCase();
      return { t: 'kv', rows: [[`${u}, in this month`, money(r?.month_cents ?? 0, cur)], [`${u}, in this year`, money(r?.year_cents ?? 0, cur)], [`${u}, still owed`, money(owed(cur), cur)]] }; }),
      { t: 'quiet', text: `${m.open_invoices} open ${m.open_invoices === 1 ? 'invoice' : 'invoices'}, ${m.overdue_invoices} overdue. Books closed through ${m.last_close ?? 'no month yet'}.` }] });
  }
  if (h) blocks.push(stats([['Emails queued', h.outbox_queued + h.email_jobs_pending], ['Emails failed', h.outbox_failed, h.outbox_failed ? 'bad' : 'ok'], ['Open reports', h.bug_reports.length, h.bug_reports.length ? 'warn' : 'ok'], ['Search Console', h.gsc?.status === 'connected' ? 'Connected' : 'Not connected', h.gsc?.status === 'connected' ? 'ok' : 'warn'], ...(home ? [['Browser errors', h.client_errors.length, h.client_errors.length ? 'warn' : 'ok'] as [string, number, 'ok' | 'warn']] : [])]));
  const heal = home?.heal, still = heal ? heal.open + heal.escalated : 0;
  if (heal) blocks.push(stats([['Fixed by itself, 7 days', heal.healed_7d], ['Still open', still, still ? 'warn' : 'ok']]));
  if (setup.length) blocks.push({ t: 'h2', text: 'Still to set up' }, list(setup.map((s) => ({ id: s.label, title: s.label, detail: s.why, to: s.href })), ''));
  blocks.push(list(pages.map(([to, title, detail]) => ({ id: to, title, detail, to })), 'Nothing here.'));
  return { title: TITLE[group] ?? 'Admin', blocks, path: group === 'overview' ? '/admin' : undefined };
}

// ---------------------------------------------------------------- clients
export interface Client { id: string; name: string; email: string; company: string | null; created_at: string; activated_at: string | null; last_sign_in_at: string | null; delete_asked_at: string | null; closed_at: string | null; terms_version: string | null; terms_accepted_at: string | null; terms_current: boolean; projects: number; merged_into?: string | null; merged_name?: string | null; joined?: Array<{ email: string; confirmed: boolean }>; twin?: string | null }
/** One client's page: the card, an email into their conversation, and the way to everything they wrote. */
const clientDoc = (c: Client): ViewDoc => ({ title: c.name, path: `/admin/clients?history=${c.id}`, blocks: [{ t: 'button', label: 'Clients', to: '/admin/clients', kind: 'quiet' }, clientCard(c, true),
  ...(c.merged_into ? [note('This account was joined to another one. Everything is there.'), { t: 'button', label: c.merged_name ?? 'Open it', to: `/admin/clients?history=${c.merged_into}` } as Block] : []),
  ...(c.joined?.length ? [{ t: 'quiet', text: `Joined to this account: ${c.joined.map((x) => `${x.email} (${x.confirmed ? 'signs in too' : 'not confirmed yet'})`).join(', ')}.` } as Block] : []),
  ...(c.twin ? [note(SUGGEST, 'warn'), { t: 'button', label: 'See if they can be joined', to: joinUrl(c.id, c.twin) } as Block] : []),
  ...(c.closed_at ? [] : [{ t: 'button', label: 'Join with another account', kind: 'quiet', to: joinUrl(c.id) } as Block]),
  ...(c.closed_at ? [] : [{ t: 'h2', text: `Email ${c.email}` }, { t: 'quiet', text: 'It is in this client\'s conversation in the inbox, and you get a To do when they answer.' },
    form('email', [txt('subject', 'Subject', '', { required: true }), long('body', 'Message', '', { required: true })], act('client_email', 'Send email', { kind: 'primary', params: { id: c.id } }))] as Block[])] });
/** Two accounts of one person (0165): which one, what moves, the press. */
export function joinDoc(j: Join, asked: string | null): ViewDoc {
  const top: Block[] = [{ t: 'button', label: 'Clients', to: '/admin/clients', kind: 'quiet' }], page = (path: string, blocks: Block[]): ViewDoc => ({ title: 'Join two accounts', path, blocks: [...top, ...blocks] });
  const side = (title: string, s: Side): Block => ({ t: 'card', blocks: [{ t: 'quiet', text: title }, { t: 'h3', text: s.name }, { t: 'kv', rows: sideLines(s, when) }] });
  const d = j.drop && !j.block ? { ...j, drop: j.drop } : null, moves = d ? moving(j.moves ?? {}) : [];
  if (!d) return page(joinUrl(j.keep.id), [side('This account stays', j.keep), ...(j.block ? [note(j.block, 'bad')] : []), ...(j.twin ? [{ t: 'quiet', text: SUGGEST } as Block, { t: 'button', label: `${j.twin.name}, ${j.twin.email}`, to: joinUrl(j.keep.id, j.twin.id) } as Block] : []),
    form('find', [txt('email', 'Email address of the other account', asked ?? '', { required: true })], act('find', 'Find it'))]);
  return page(joinUrl(d.keep.id, d.drop.id), [side('This account stays', d.keep), side('This one joins it', d.drop), { t: 'h2', text: 'What happens' },
    { t: 'p', text: moves.length ? `Moves over: ${moves.join(', ')}.` : 'The second account is empty: nothing has to move.' }, ...after(d).map((text): Block => ({ t: 'quiet', text })), ...(d.same_name ? [] : [note(NOT_SAME, 'warn')]),
    form('join', [{ id: 'sure', kind: 'switch', label: SURE, value: false }], act('join', 'Join the accounts', { kind: 'danger', params: { seen: d.seen ?? '' }, confirm: `Join ${d.drop.email} to ${d.keep.email}? This cannot be undone.` })),
    { t: 'button', label: 'Keep the other one', kind: 'quiet', to: joinUrl(d.drop.id, d.keep.id) }]);
}
export function clientsDoc(rows: Client[], q: string | null, history?: string | null): ViewDoc {
  const one = rows.find((c) => c.id === history);
  if (one) return clientDoc(one);
  const shown = rows.filter((c) => has(q, c.name, c.email, c.company));
  const blocks: Block[] = [];
  if (!shown.length) blocks.push(list([], q ? 'No client matches that search.' : 'No client accounts yet.'));
  for (const c of shown) blocks.push(clientCard(c));
  return { title: 'Clients', blocks, search: true, path: '/admin/clients' };
}
function clientCard(c: Client, page = false): Block {
  const badges: Array<{ text: string; tone?: 'ok' | 'warn' | 'bad' | 'accent' }> = [c.merged_into ? { text: 'joined' } : c.closed_at ? { text: 'closed' } : c.activated_at ? { text: 'open', tone: 'ok' } : { text: 'proposal only' }];
  if (c.delete_asked_at && !c.closed_at) badges.push({ text: 'asked to close', tone: 'bad' });
  if (c.twin && !page) badges.push({ text: 'two accounts?', tone: 'warn' });
  const inner: Block[] = [{ t: 'h3', text: `${c.name}${c.company ? `, ${c.company}` : ''}` }, { t: 'quiet', text: c.email }, { t: 'badges', items: badges },
    { t: 'kv', rows: [['Projects', String(c.projects)], ['Terms', c.terms_version ? `${c.terms_version}, ${c.terms_current ? 'current' : 'older version'}` : 'not accepted yet'], ...(c.terms_version ? [['Accepted', when(c.terms_accepted_at)] as [string, string]] : []), ['Last sign-in', when(c.last_sign_in_at) || 'never']] }];
  if (!page) inner.push({ t: 'button', label: 'Open', kind: 'quiet', to: `/admin/clients?history=${c.id}` });
  else inner.push({ t: 'button', label: 'History', kind: 'quiet', to: `/staff/inbox?person=${c.id}` });
  if (!c.closed_at) inner.push({ t: 'button', label: 'View as', kind: 'quiet', act: act('view_as', 'View as', { params: { id: c.id } }) });
  if (page && !c.closed_at) inner.push({ t: 'button', label: 'Close the account', kind: 'quiet', act: act('client_close', 'Close the account', { kind: 'danger', params: { id: c.id }, confirm: `Close the account of ${c.name}? It ends access at once. Invoices and signed statements stay as records.` }) });
  return { t: 'card', blocks: inner };
}

// ---------------------------------------------------------------- emails
export interface Outbox { id: string; code: string | null; to: string; subject: string; category: string; status: string; attempts: number; provider: string | null; last_error: string | null; created_at: string; sent_at: string | null }
export function emailsDoc(r: { rows: Outbox[]; suppressed: number }, q: string | null): ViewDoc {
  const rows = r.rows.filter((o) => has(q, o.code, o.subject, o.to, o.status));
  return { title: 'Emails', search: true, live: 60, path: '/admin/emails', blocks: [
    { t: 'h2', text: 'Outbox' }, { t: 'quiet', text: `${r.suppressed} suppressed addresses (bounces, complaints, unsubscribes).` },
    list(rows.map((o) => ({ id: o.id, title: o.subject, detail: [(o.code ?? '').replace(/_/g, ' '), `To ${o.to}`, o.provider === 'ses' ? 'by Amazon SES' : o.provider ? `by ${o.provider}` : '', `${o.attempts} ${o.attempts === 1 ? 'try' : 'tries'}`, o.last_error ?? ''].filter(Boolean).join(', '), trailing: when(o.created_at), badge: { text: o.status, tone: o.status === 'sent' ? 'ok' : o.status === 'failed' ? 'bad' : 'accent' } })), q ? 'No email matches that search.' : 'No email has been queued yet.')] };
}

// ---------------------------------------------------------------- stats
export interface Stat { code: string; value: number; suffix: string; label: string; source_note: string | null }
export function statsDoc(rows: Stat[]): ViewDoc {
  const blocks: Block[] = [{ t: 'quiet', text: 'A stat shows on the home page only when it has a source note of at least ten characters: where the number comes from and the date it was counted. Clear the note to hide it.' }];
  if (!rows.length) blocks.push(list([], 'No stat yet.'));
  for (const x of rows) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: x.label }, { t: 'badges', items: [{ text: x.source_note ? 'shown' : 'hidden', tone: x.source_note ? 'ok' : 'warn' }] },
    form(`stat-${x.code}`, [num('value', `${x.label} value`, x.value), txt('source_note', `${x.label} source`, x.source_note ?? '', { hint: 'Source and date' })], act('stat_save', 'Save', { params: { code: x.code } }))] });
  return { title: 'Results stats', blocks, path: '/admin/stats' };
}
export function statsChart(rows: Stat[]): Block[] {
  const shown = rows.filter((x) => x.source_note).length;
  return [{ t: 'list', title: 'Shown on the home page', items: [{ id: 'part:shown', title: 'Shown', trailing: String(shown), badge: { text: 'ok', tone: 'ok' } }, { id: 'part:hidden', title: 'Hidden', trailing: String(rows.length - shown), badge: { text: 'warn', tone: 'warn' } }] }];
}

// ---------------------------------------------------------------- team and audit
export function teamDoc(r: { rows: TeamRow[] }, q: string | null): ViewDoc {
  const rows = r.rows.filter((p) => has(q, p.name, p.role, p.extra)), can = rows.filter((p) => secondRoles(p).length);
  return { title: 'Team', search: true, path: '/admin/team', blocks: [{ t: 'quiet', text: 'People and their main role are managed at the Almash hub. Suspending someone there ends their access here at once.' },
    list(rows.map((p) => ({ id: p.id, title: p.name, detail: `${roleName(p.role)}${p.owner ? ' (owner)' : ''}${p.extra ? ` and ${roleName(p.extra)}, now in ${roleName(p.now)}` : ''}`, trailing: when(p.last_sign_in_at) || 'never signed in', badge: { text: p.active ? 'active' : 'suspended', tone: p.active ? 'ok' : 'accent' } })), q ? 'Nobody matches that search.' : 'Nobody has signed in yet.'),
    ...(can.length ? [{ t: 'h2', text: 'Second role' } as Block, { t: 'quiet', text: 'The person works in one of the two at a time and switches on Today.' } as Block] : []),
    ...can.map((p): Block => ({ t: 'card', blocks: [{ t: 'h3', text: p.name }, form(`role-${p.id}`, [pick('role', `Second role beside ${roleName(p.role)}`, p.extra ?? '', [['', 'None'], ...secondRoles(p)])], act('staff_role_set', 'Save', { params: { id: p.id } }))] }))] };
}
export function auditDoc(r: { rows: Array<{ id: number; at: string; actor: string; action: string; subject: string | null }> }, q: string | null): ViewDoc {
  const rows = r.rows.filter((a) => !auditQuiet(a.action, a.subject)).map((a) => ({ ...a, who: auditWho(a.actor), ...auditWords(a.action, a.subject, INBOX_WORDS) })).filter((a) => has(q, a.who, a.what, a.on));
  return { title: 'Audit log', search: true, live: 60, path: '/admin/audit', blocks: [list(rows.map((a) => ({ id: String(a.id), title: a.what, detail: [a.who, a.on].filter(Boolean).join(', '), trailing: when(a.at) })), q ? 'Nothing matches that search.' : 'Nothing recorded yet.')] };
}

// ---------------------------------------------------------------- notes (the quiet blog)
export interface NoteRow { slug: string; title: string; description: string; status: 'published' | 'draft'; source: 'seed' | 'pipeline'; topic: string; published_at: string | null; updated_at: string }
export function notesAdminDoc(r: { rows: NoteRow[] }, q: string | null, writer: string): ViewDoc {
  const rows = r.rows.filter((x) => has(q, x.title, x.description)), live = r.rows.filter((x) => x.status === 'published').length;
  const blocks: Block[] = [stats([['Live', live], ['Taken down', r.rows.length - live]]), { t: 'quiet', text: writer }];
  if (!rows.length) blocks.push(list([], q ? 'No note matches that search.' : 'No notes yet. The hourly job adds the first ones.'));
  for (const x of rows) { const on = x.status === 'published'; blocks.push({ t: 'card', blocks: [{ t: 'h3', text: x.title }, { t: 'kv', rows: [['Status', on ? 'Live' : 'Taken down'], ['Written', x.source === 'seed' ? 'By hand' : 'By the model'], ['Published', x.published_at ? when(x.published_at) : 'never']] },
    { t: 'button', label: on ? 'Take down' : 'Publish', kind: 'quiet', act: act('note_set', on ? 'Take down' : 'Publish', { kind: on ? 'danger' : undefined, params: { slug: x.slug, live: on ? 'off' : 'on' }, confirm: on ? `Take "${x.title}" off the site?` : `Publish "${x.title}"?` }) }] }); }
  return { title: 'Notes', blocks, search: true, path: '/admin/notes' };
}

// ---------------------------------------------------------------- personal pages (REQ-115)
export function pagesDoc(r: { rows: PageRow[] }, q: string | null): ViewDoc {
  const rows = r.rows.filter((x) => has(q, x.name, x.staff, x.handle)), blocks: Block[] = [{ t: 'quiet', text: `People in Sales write their own page under My page. ${FULL_PAGE}` }];
  if (!rows.length) blocks.push(list([], q ? 'No page matches that search.' : 'Nobody has written a page yet.'));
  for (const x of rows) {
    const st = pageState(x), at = `/p/${x.handle}`;
    blocks.push({ t: 'card', blocks: [{ t: 'h3', text: x.name }, { t: 'badges', items: [{ text: st.text, tone: st.tone === 'hot' ? 'bad' : st.tone === 'ok' ? 'ok' : undefined }] },
      { t: 'kv', rows: [['Person', x.staff], ['Address', at], ...(x.taken_down ? [['Reason', x.reason ?? '']] as Array<[string, string]> : []), ['Enquiries from it', String(x.leads)], ['Full page', x.full ? (x.until ? `Until ${when(x.until)}` : 'Yes, with no end date') : 'No'],
        ...(x.domain ? [['Own domain', `${x.domain}${x.domain_live ? '' : ' (not working yet)'}`]] as Array<[string, string]> : []), ['Changed', when(x.updated_at)]] },
      ...(x.live ? [{ t: 'button', label: 'See the page', to: at, kind: 'quiet' } as Block] : []),
      x.taken_down ? { t: 'button', label: 'Allow it again', kind: 'quiet', act: act('page_takedown', 'Allow it again', { params: { handle: x.handle, on: 'false' } }) }
        : form(`down-${x.handle}`, [txt('reason', 'Reason (the person reads it)', '', { required: true })], act('page_takedown', 'Take it down', { kind: 'danger', params: { handle: x.handle, on: 'true' } })),
      x.full ? { t: 'button', label: 'End the full page', kind: 'quiet', act: act('plan_grant_end', 'End the full page', { params: { subject: x.subject }, confirm: `End the full page of ${x.name}?` }) }
        : form(`full-${x.handle}`, [{ id: 'until', kind: 'date', label: 'Until (empty: no end)', value: '' }, txt('note', 'Note (optional)')], act('plan_grant', 'Give the full page', { params: { subject: x.subject } }))] });
  }
  return { title: 'Personal pages', blocks, search: true, path: '/admin/pages' };
}

// ---------------------------------------------------------------- redirects
export function redirectsDoc(r: { rows: Array<{ from: string; to: string; code: number; created_at: string }> }, q: string | null): ViewDoc {
  const rows = r.rows.filter((x) => has(q, x.from, x.to));
  const blocks: Block[] = [{ t: 'h2', text: 'Add or change a redirect' },
    form('redirect-new', [txt('from', 'Old address', '', { required: true, hint: '/old-page' }), txt('to', 'Goes to', '', { required: true, hint: '/services' }), pick('code', 'Kind', '301', [['301', 'Permanent (301)'], ['302', 'Temporary (302)']])], act('redirect_save', 'Save redirect')),
    { t: 'quiet', text: 'A new redirect starts working within five minutes. Saving an old address that is already listed changes where it goes.' },
    { t: 'h2', text: `Redirects (${r.rows.length})` }];
  if (!rows.length) blocks.push(list([], q ? 'No redirect matches that search.' : 'No redirects yet.'));
  for (const x of rows) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: x.from }, { t: 'kv', rows: [['Goes to', x.to], ['Kind', x.code === 301 ? 'Permanent' : 'Temporary'], ['Added', when(x.created_at)]] }, { t: 'button', label: 'Remove', kind: 'quiet', act: act('redirect_delete', 'Remove', { kind: 'danger', params: { from: x.from }, confirm: `Remove the redirect from ${x.from}?` }) }] });
  return { title: 'Redirects', blocks, search: true, path: '/admin/redirects' };
}

// ---------------------------------------------------------------- marketing email (REQ-045)
const MAIL = '/admin/greetings', STATE_TONE = { draft: undefined, scheduled: 'accent', sending: 'accent', sent: 'ok', stopped: 'warn' } as const;
const mailHead = (on: string, blocked: string | null): Block[] => [
  ...(blocked ? [note(blocked === 'address' ? 'No marketing email goes out until the mailing address is filled in, under Settings.' : 'No marketing email goes out while email is switched off in Settings.', 'warn')] : []),
  { t: 'chips', items: [['Emails', ''], ['Calendar', '?view=calendar'], ['Holiday greetings', '?view=greetings']].map(([label, v]) => ({ label: label!, to: MAIL + v, on: on === label })) }];
/** The emails an Admin writes (0166): the list, one of them (`id`, or `new`), or a month. */
export function marketingDoc(d: Campaigns, o: { view?: string | null; id?: string | null; q?: string | null }): ViewDoc {
  const doc = (blocks: Block[], on = 'Emails', more: Partial<ViewDoc> = {}): ViewDoc => ({ title: 'Marketing email', blocks: [...mailHead(on, d.blocked), ...blocks], path: MAIL, ...more });
  if (o.view === 'calendar') {
    const m = calendarMonth(d.calendar), days = m.days.filter((x) => x.entries.length);
    return doc([{ t: 'h2', text: m.title }, { t: 'chips', items: [{ label: 'Earlier', to: `${MAIL}?view=calendar&month=${monthStep(d.calendar.month, -1)}` }, { label: 'Later', to: `${MAIL}?view=calendar&month=${monthStep(d.calendar.month, 1)}` }] },
      ...(m.allMonth.length ? [{ t: 'quiet', text: `All month: ${m.allMonth.join(', ')}.` } as Block] : []),
      list(days.flatMap((x) => x.entries.map((e, i) => ({ id: `${x.on}-${i}`, title: e.title, detail: e.detail, trailing: dayMonth(x.on), to: e.id ? `${MAIL}?id=${e.id}` : undefined }))), 'Nothing is planned in this month.')], 'Calendar');
  }
  if (!o.id) return doc([{ t: 'quiet', text: reach(d) }, { t: 'button', label: 'Write an email', to: `${MAIL}?id=new`, kind: 'primary' },
    list(d.rows.filter((r) => has(o.q, r.subject, kindName(r.kind))).map((r) => ({ id: r.id, title: r.subject, detail: [kindName(r.kind), r.send_at ? when(r.send_at) : '', r.people ? `${r.sent} sent, ${r.failed} failed, ${r.unsubscribed} unsubscribed` : ''].filter(Boolean).join(', '),
      badge: { text: STATE[r.status], tone: STATE_TONE[r.status] }, to: `${MAIL}?id=${r.id}` })), 'No email yet. Write one, look at it, send yourself a test, then pick its day.')], 'Emails', { search: true });
  const r = d.rows.find((x) => x.id === o.id);
  if (!r && o.id !== 'new') return doc([note('That email is not here any more.', 'warn')]);
  const look: Block[] = r ? [{ t: 'h2', text: 'How it reads' }, { t: 'card', blocks: [{ t: 'h3', text: r.subject }, { t: 'p', text: 'Hi Ada,' }, ...r.body.split(/\n\s*\n/).map((text): Block => ({ t: 'p', text })), ...(r.button_label && r.button_path ? [{ t: 'button', label: r.button_label, to: r.button_path, kind: 'quiet' } as Block] : []), { t: 'p', text: 'Your TokenRocket team' }, { t: 'quiet', text: 'With our address and an unsubscribe link below.' }] }] : [];
  if (r && r.status !== 'draft') return doc([{ t: 'h2', text: r.subject }, { t: 'kv', rows: [['State', STATE[r.status]], ['Kind', kindName(r.kind)], ['Leaves', when(r.send_at)], ...(r.by ? [['Scheduled by', r.by]] : []), ...(r.stop_reason ? [['Why it stopped', r.stop_reason]] : []), ...(r.status === 'scheduled' ? [['Would get it', peopleWord(d.people)]] : [])] as [string, string][] },
    ...(r.started_at ? [stats([['Sent', r.sent], ['Waiting', r.waiting], ['Failed or came back', r.failed], ['Left out', r.skipped], ['Unsubscribed', r.unsubscribed]])] : []),
    ...(r.status === 'scheduled' || r.status === 'sending' ? [{ t: 'button', label: r.status === 'scheduled' ? 'Stop it and change it' : 'Stop sending', act: act('campaign_stop', 'Stop', { params: { id: r.id }, confirm: r.status === 'scheduled' ? 'Nobody has it yet. Stop it?' : 'Who waits will not get it. Stop it?' }), kind: 'quiet' } as Block] : []), ...look]);
  return doc([{ t: 'h2', text: r ? 'Your draft' : 'A new email' },
    form(`email-${r?.id ?? 'new'}`, [pick('kind', 'What is it?', r?.kind ?? 'newsletter', KINDS_OF_MAIL), txt('subject', 'Subject', r?.subject, { required: true }), long('body', 'Message', r?.body, { required: true, hint: 'An empty line starts a new paragraph. A line that starts with * is a list line.' }),
      txt('button_label', 'Words on the button', r?.button_label), txt('button_path', 'Page it opens', r?.button_path, { hint: 'A public page of our own site, such as /playbooks. Leave both empty for no button.' })], act('campaign_save', r ? 'Save' : 'Save and preview', { params: { id: r?.id ?? '' } })),
    ...look, ...(r ? [{ t: 'button', label: 'Send a test to me', act: act('campaign_test', 'Send a test to me', { params: { id: r.id } }), kind: 'quiet' } as Block, { t: 'h2', text: 'Send it' } as Block, { t: 'quiet', text: reach(d) } as Block,
      form('schedule', [{ id: 'day', kind: 'date', label: 'Day', value: '', required: true }, pick('hour', 'Hour in Toronto', '10', HOURS)], act('campaign_schedule', 'Schedule', { params: { id: r.id } })),
      { t: 'button', label: 'Remove the draft', act: act('campaign_remove', 'Remove', { params: { id: r.id }, confirm: 'Remove this draft?', kind: 'danger' }), kind: 'quiet' } as Block] : [])]);
}
export function greetingsDoc(d: GreetingList & { blocked: string | null }, q: string | null): ViewDoc {
  const rows = d.rows.filter((r) => has(q, r.name, r.greeting));
  const blocks: Block[] = [...mailHead('Holiday greetings', d.blocked), { t: 'h2', text: 'Holiday greetings' }, { t: 'quiet', text: 'Words only, no gift.' },
    form('greetings', [flag('enabled', 'Send a greeting on each holiday', d.settings.enabled)], act('greeting_save', 'Save'))];
  if (!rows.length) blocks.push(list([], 'No holiday matches that search.'));
  for (const r of rows) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: r.name }, { t: 'kv', rows: [['Next', r.next_on ? greetingDay(r.next_on) : 'No date'], ['Last', r.last ? `${r.last.queued} of ${r.last.people} people` : 'Not sent yet']] },
    form(`greeting-${r.code}`, [txt('greeting', 'Greeting (the subject)', r.greeting, { required: true }), long('message', 'Message', r.message, { required: true }),
      ...(r.next_on ? [{ id: 'next_on', kind: 'date', label: 'Next day (7 days either way)', value: r.next_on, required: true } as Field] : []), flag('enabled', 'Send this greeting', r.enabled)], act('greeting_save', 'Save', { params: { code: r.code } }))] });
  return { title: 'Marketing email', blocks, search: true, path: '/admin/greetings' };
}

// ---------------------------------------------------------------- wallets
export interface Wallets { assets: Array<{ code: string; chain: string; symbol: string; name: string; contract: string | null; stable: string | null; confirmations: number; enabled: boolean; offered: boolean }>;
  wallets: Array<{ id: string; chain: string; label: string | null; address: string | null; xpub: string | null; next_index: number; active: boolean; created_at: string; created_by: string | null; retired_at: string | null }>; settings: Record<string, unknown> }
export function walletsDoc(w: Wallets): ViewDoc {
  const active = w.wallets.filter((x) => x.active), old = w.wallets.filter((x) => !x.active);
  const blocks: Block[] = [note('Paste public receiving addresses only. Never a private key, a seed or recovery phrase, or a key file: nobody at TokenRocket ever needs one here, and the site refuses them. Copy each address from the wallet itself and check the first and last characters.', 'warn'),
    { t: 'h2', text: 'Receiving wallets in use' }];
  if (!active.length) blocks.push(list([], 'No wallet yet, so no coin is offered to clients. Add one below.'));
  for (const x of active) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: `${chainName(x.chain)}${x.label ? `, ${x.label}` : ''}` }, { t: 'code', text: x.xpub ? `${x.xpub.slice(0, 14)}...${x.xpub.slice(-6)} (a new address per invoice, ${x.next_index} used)` : x.address ?? '', copy: !x.xpub },
    { t: 'quiet', text: `Since ${when(x.created_at)}${x.created_by ? `, ${x.created_by}` : ''}` },
    { t: 'button', label: 'Stop using', kind: 'quiet', act: act('wallet_retire', 'Stop using', { kind: 'danger', params: { id: x.id }, confirm: `Stop using this ${chainName(x.chain)} wallet? Transfers still on their way to it are matched by hand under Payments.` }) }] });
  blocks.push({ t: 'h2', text: 'Add or replace a wallet' },
    form('wallet-new', [pick('chain', 'Network', 'bitcoin', CHAINS.map((c) => [c, chainName(c)])), txt('address', 'Receiving address'), txt('label', 'Label (optional)'), txt('xpub', 'Bitcoin only, instead of one address: the account xpub or zpub (each invoice gets its own address; set your wallet gap limit to 200)')], act('wallet_save', 'Save', { confirm: 'Save this receiving wallet? Saving a network that has a wallet replaces it.' })),
    { t: 'quiet', text: 'Saving a network that has a wallet replaces it. The old one is kept on record and transfers still on their way to it are matched by hand under Payments.' },
    { t: 'h2', text: 'Coins' });
  if (!w.assets.length) blocks.push(list([], 'No coin is set up.'));
  for (const a of w.assets) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: `${a.symbol} (${a.name})` }, { t: 'badges', items: [{ text: a.offered ? 'offered' : a.enabled ? 'no wallet' : 'off', tone: a.offered ? 'ok' : undefined }] }, { t: 'kv', rows: [['Network', chainName(a.chain)], ['Contract', a.contract ?? 'native coin']] },
    form(`asset-${a.code}`, [num('confirmations', `Confirmations for ${a.symbol} on ${chainName(a.chain)}`, a.confirmations), pick('enabled', `Offer ${a.symbol} on ${chainName(a.chain)}`, String(a.enabled), [['true', 'On'], ['false', 'Off']])], act('asset_save', 'Save', { params: { code: a.code } }))] });
  blocks.push({ t: 'quiet', text: 'Rate hold, late-payment watch and tolerances are under Settings, Crypto.' });
  if (old.length) blocks.push(list(old.map((x) => ({ id: x.id, title: `${chainName(x.chain)}${x.label ? `, ${x.label}` : ''}`, detail: x.address ?? 'xpub', trailing: `Retired ${when(x.retired_at)}` })), '', 'Wallets no longer used'));
  return { title: 'Wallets', blocks, path: '/admin/wallets' };
}

// ---------------------------------------------------------------- prices
export interface PriceItem { id: string; service_slug: string | null; kind: string; name: string; detail: string | null; usd_cents: number | null; cad_cents: number | null; weeks: number | null; active: boolean; sort: number }
const priceForm = (i: PriceItem | null, services: Array<{ slug: string; title: string }>): Block => form(i ? `price-${i.id}` : 'price-new', [
  pick('service', 'Service', i?.service_slug ?? '', [['', 'Any service'], ...services.map((s): [string, string] => [s.slug, s.title])]),
  txt('name', 'Name', i?.name ?? '', { required: true }), pick('kind', 'Kind', i?.kind ?? 'package', [['package', 'Package'], ['addon', 'Add-on']]),
  num('usd', 'USD', usd(i?.usd_cents ?? null)), num('cad', 'CAD', usd(i?.cad_cents ?? null)), num('weeks', 'Weeks', i?.weeks ? String(i.weeks) : ''),
  ...(i ? [pick('active', 'Shown', String(i.active), [['true', 'On'], ['false', 'Off']])] : []),
  long('detail', 'What is included (shown on the proposal)', i?.detail ?? '')], act('price_save', i ? 'Save' : 'Add', { params: i ? { id: i.id } : undefined }));
export function pricesDoc(r: { items: PriceItem[]; services: Array<{ slug: string; title: string }> }): ViewDoc {
  const blocks: Block[] = [{ t: 'h2', text: 'Add a package or add-on' }, priceForm(null, r.services), { t: 'h2', text: 'Price list' }];
  if (!r.items.length) blocks.push(list([], 'No prices yet. Proposals can still be written line by line until our prices are entered here.'));
  for (const i of r.items) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: i.name }, { t: 'badges', items: [{ text: i.active ? i.kind : 'off', tone: i.active ? 'ok' : undefined }] }, { t: 'quiet', text: [money(i.usd_cents, 'usd'), money(i.cad_cents, 'cad')].filter(Boolean).join(' / ') }, priceForm(i, r.services)] });
  return { title: 'Prices', blocks, path: '/admin/prices' };
}

// ---------------------------------------------------------------- statement of work
export function sowDoc(a: { title?: string; version?: number; body?: string; versions: Array<{ version: number; published_at: string }> }): ViewDoc {
  return { title: 'Statement of work', path: '/admin/sow', blocks: [{ t: 'h2', text: `Current wording, version ${a.version ?? 1}` },
    { t: 'quiet', text: 'Fields: number, provider, client_name, client_company, project_name, date, summary, lines, milestones, subtotal, tax, total, deposit, deposit_pct, balance_days, cancel_pct. Lines starting with # are the title, ## a heading, - a list item. Have counsel review any change.' },
    form('sow', [txt('title', 'Title', a.title ?? 'Statement of work'), long('body', 'Text', a.body ?? '')], act('sow_publish', 'Publish a new version', { confirm: 'Publish a new version? It applies to proposals sent from now on.' })),
    list(a.versions.map((v) => ({ id: String(v.version), title: `Version ${v.version}`, trailing: when(v.published_at) })), 'No version yet.', 'Versions')] };
}

// ---------------------------------------------------------------- alert rules
export interface Rule { rule: string; label: string; grp: string; who: string[]; tier: string; topic: string; enabled: boolean; fixed: boolean; hint: string | null }
export function alertsDoc(r: { rows: Rule[] }): ViewDoc {
  const blocks: Block[] = [{ t: 'h2', text: 'Staff alerts' }, { t: 'quiet', text: 'Urgent alerts show at once, even in a person\'s quiet hours. Ordinary alerts wait until their quiet hours end. Every change is in the audit log.' }];
  if (!r.rows.length) blocks.push(list([], 'No alert rule yet.'));
  for (const x of r.rows) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: x.label }, ...(x.hint ? [{ t: 'quiet', text: x.hint } as Block] : []),
    form(`rule-${x.rule}`, [...(x.fixed ? [] : [flag('enabled', 'On', x.enabled), pick('tier', 'How loud', x.tier, TIERS)]), ...ROLES.map((role) => flag(`who_${role}`, `Alert ${role}`, x.who.includes(role)))], act('alert_rule_save', 'Save', { params: { rule: x.rule, fixed: x.fixed, tier_fixed: x.tier } }))] });
  return { title: 'Alert rules', blocks, path: '/admin/alerts' };
}
/** The door params for alert_rule_save, as the website form sends them: a ticked switch is "on", ticked roles are one comma list. */
export function alertParams(b: Record<string, unknown>): Record<string, unknown> {
  const fixed = b.fixed === true || b.fixed === 'true';
  const p: Record<string, unknown> = { rule: String(b.rule ?? ''), enabled: fixed || b.enabled === true ? 'on' : undefined, tier: fixed ? String(b.tier_fixed ?? '') : String(b.tier ?? '') };
  const who = ROLES.filter((r) => b[`who_${r}`] === true);
  if (who.length) p.who = who.join(',');
  return p;
}

// ---------------------------------------------------------------- settings
export type { SettingRow };
export interface EmailRule { template: string; label: string | null; default: 'now' | 'digest' | 'off'; mine: 'now' | 'digest' | 'off' | null; locked: boolean }
const WORD = { now: 'At once', digest: 'Daily email', off: 'Off' } as const;
/** One setting as the app asks for it: the website's own label, help and way of typing (settings-model.ts). */
function settingField(f: Setting): Field {
  const label = f.unit ? `${f.label} (${f.unit})` : f.label, rows = ['long', 'lines', 'options', 'json'].includes(f.kind);
  if (f.kind === 'switch') return flag('value', label, f.shown === 'true');
  if (f.kind === 'choice') return pick('value', label, f.shown, f.choices ?? []);
  return rows ? long('value', label, f.shown) : txt('value', label, f.shown);
}
/** A section at a time (?section=) with a search over all of it (?q=), like the website's page. */
export function settingsDoc(rows: SettingRow[], rules: EmailRule[], q: string | null, section: string | null = null): ViewDoc {
  const sections = sectionsOf(rows), all = [...sections, MY_EMAILS], at = (id: string, key = '') => `/admin/settings?section=${encodeURIComponent(id)}${key ? `#s-${key}` : ''}`;
  const doc = (blocks: Block[], title = 'Settings'): ViewDoc => ({ title, blocks, search: true, path: '/admin/settings' });
  if (q?.trim()) return doc([list(findSettings(sections, q).map(({ section: s, field: f }) => ({ id: f.key, title: f.label, detail: `${s.title}${f.help ? `. ${f.help}` : ''}`, to: at(s.id, f.key) })), 'No setting matches. Try one word, such as deposit, reply or digest.')]);
  const open = all.find((s) => s.id === section);
  if (!open) return doc([list(all.map((s) => ({ id: s.id, title: s.title, detail: s.about, to: at(s.id) })), 'No settings yet.')]);
  const top: Block[] = [{ t: 'chips', items: [{ label: 'All sections', to: '/admin/settings' }] }, { t: 'h2', text: open.title }, { t: 'quiet', text: open.about }];
  if ('fields' in open) return doc([...top, ...(open as Filled).fields.map((f): Block => ({ t: 'card', id: `s-${f.key}`, blocks: [
    form(`set-${f.key}`, [settingField(f)], act('setting_set', 'Save', { params: { key: f.key } })),
    ...(f.help ? [{ t: 'quiet', text: f.help } as Block] : []), ...(f.isPublic ? [{ t: 'quiet', text: 'Shown on the site.' } as Block] : [])] }))]);
  if (!rules.length) return doc([...top, list([], 'No staff email has been sent yet, so there is nothing to choose.')]);
  return doc([...top, ...rules.map((r): Block => {
    const name = emailName(r.template, r.label);
    return { t: 'card', blocks: [{ t: 'p', text: name }, r.locked ? { t: 'quiet', text: 'Always at once.' }
      : form(`mail-${r.template}`, [pick('mode', 'How it comes', r.mine ?? '', [['', `The usual: ${WORD[r.default].toLowerCase()}`], ['now', WORD.now], ['digest', WORD.digest], ['off', WORD.off]])], act('email_rule_set', 'Save', { params: { template: r.template } }))] };
  })]);
}

// ---------------------------------------------------------------- company documents
export interface CompanyDoc { id: string; kind: string; title: string; current_version: number; archived_at: string | null; updated_at: string }
export function companyDocsDoc(documents: CompanyDoc[], archived: boolean, q: string | null): ViewDoc {
  const rows = documents.filter((d) => has(q, d.title, d.kind));
  const pull: PullAct[] = [{ id: 'arch', label: archived ? 'Hide archived' : 'Show archived', to: archived ? '/admin/company-documents' : '/admin/company-documents?status=archived' }];
  return { title: 'Company documents', search: true, pull, path: '/admin/company-documents', blocks: [
    { t: 'card', blocks: [{ t: 'h2', text: 'Add a document' }, form('doc-new', [txt('title', 'Title', '', { required: true }), pick('kind', 'Kind', 'other', KINDS), long('notes', 'Notes (optional)'), pdfField('PDF file, up to 20 MB')], act('company_document_upload', 'Upload'))] },
    { t: 'quiet', text: archived ? 'Showing all documents, archived too.' : 'Showing current documents.' },
    list(rows.map((d) => ({ id: d.id, title: d.title, detail: `${KINDS.find(([k]) => k === d.kind)?.[1] ?? d.kind}, version ${d.current_version}`, trailing: when(d.updated_at), badge: { text: d.archived_at ? 'Archived' : 'Current', tone: d.archived_at ? 'accent' : 'ok' }, to: `/admin/company-documents/${d.id}` })), q ? 'No document matches that search.' : 'No documents yet.')] };
}
export interface CompanyDocFull { id: string; kind: string; title: string; notes: string | null; current_version: number; archived_at: string | null; versions: Array<{ version: number; bytes: number; sha256: string; note: string | null; uploaded_by: string | null; created_at: string }> }
export function companyDocDoc(d: CompanyDocFull): ViewDoc {
  return { title: d.title, path: `/admin/company-documents/${d.id}`, blocks: [
    form('doc-details', [txt('title', 'Title', d.title, { required: true }), pick('kind', 'Kind', d.kind, KINDS), long('notes', 'Notes', d.notes ?? '')], act('company_document_set', 'Save details', { params: { id: d.id } })),
    { t: 'button', label: d.archived_at ? 'Restore this document' : 'Archive this document', kind: 'quiet', act: act('company_document_set', d.archived_at ? 'Restore this document' : 'Archive this document', { params: { id: d.id, archived: d.archived_at ? 'false' : 'true' }, confirm: d.archived_at ? undefined : 'Archive this document?' }) },
    ...(d.archived_at ? [] : [{ t: 'card', blocks: [{ t: 'h2', text: `Upload version ${d.current_version + 1}` }, form('doc-version', [txt('note', 'What changed (optional)'), pdfField('PDF file, up to 20 MB')], act('company_document_upload', 'Upload new version', { params: { id: d.id } }))] } as Block]),
    { t: 'h2', text: 'Versions' },
    ...(d.versions.length ? d.versions.map((v): Block => ({ t: 'card', blocks: [{ t: 'h3', text: `v${v.version}` }, { t: 'kv', rows: ([['Added', when(v.created_at)], ['By', v.uploaded_by ?? ''], ['Size', `${Math.max(1, Math.round(v.bytes / 1024))} KB`], ['What changed', v.note ?? '']] as [string, string][]).filter(([, x]) => x) },
      { t: 'button', label: 'Download', kind: 'quiet', act: act('file', 'Download', { params: { kind: 'company', id: d.id, v: v.version, name: d.title } }) }] })) : [list([], 'No version yet.')])] };
}
