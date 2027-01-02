// The staff portal as view documents (REQ-094): each builder takes the same door answer the website page in src/app/staff
// reads and returns the ViewDoc the app draws. Pure (no database, no server-only import), so node --test covers every one.
// Text is the website page's own text. Every button names the same door action the page's Do form names; the database
// decides who may do it (app.door), the role checks here only mirror the page so nobody sees a button the page hides.
import { stop } from '@almash/kit/time';
import { CODE_STATE, codeLimits, prizeLine, useLine, type Codes } from '../../features/discounts/words.ts';
import { missingIn } from '../../features/proposal/missing.ts';
import { changePrice, refundLine, signedLine, SOW_DOCS } from '../../features/proposal/words.ts';
import type { Act, Block, Field, Item, PullAct, Repeat, Tone, ViewDoc } from '@almash/kit/native-app/view';
import { ACTION_WORDS, SOCIAL_EMPTY, SOCIAL_INTRO, STATE_WORDS, channelName, dayName, formatName, monthName, planSummary, postActions, type SocialPlan } from '@almash/kit/social/model';
import { STATE_WORD, stateLine, type DocRow, type DocView } from '@almash/kit/sign-docs';
import type { Visual } from '@almash/kit/learn';
import { longDate, money } from '../../lib/money.ts';
import { staffStartLine } from '../../lib/start-by.ts';
import { changeText, figureText, sourceText, type Report } from '../../features/account/reports.ts';
import { CASE_STATUS, nextStep, pickList, type CaseList, type StaffCase } from '../../features/case-studies/staff.ts';
import { MAX_FIGURES } from '../../features/reports/rows.ts';
import { dateWords, dayMonth, shortWhen as when, torontoToday } from '../../lib/dates.ts';
import { sourceName } from '../../lib/source-words.ts';
import { chainName, txUrl } from '../../lib/crypto/chains.ts';
import { roleName } from '../../features/portal/menu.ts';
import { needsFor, nextFor, type Desk } from '../../features/portal/needs.ts';
import { waitWords } from '../../features/portal/wait.ts';
import type { LeadOffer, Waves } from '../../features/portal/types.ts';
import { canAnswer, canClaim, offerLine, unfinished } from '../../features/portal/lead-claim.ts';
import { EXTRA_ADMIN, EXTRA_HELP, type Extra } from '../../features/portal/extra-money.ts';
import { countries, HELP as DIRECT_HELP, KNOWN, LINES, type Desk as InvoiceDesk, type DirectOne } from '../../features/portal/direct-invoice.ts';
import { factsOf, FILTERS, FROM, INTRO, payers, RECEIPT_MAX, RECEIPT_TYPES, repeatFrom, stateOf, type Expense, type ExpenseDesk } from '../../features/portal/expenses.ts';
import { figures as sums, HEAD as SUMS, MONEY_HELP, projectName, sumsLine, type ProjectMoney } from '../../features/portal/project-money.ts';
import { canFix, FIX_HELP, fixTargets, kindWords, voidWords, type Mark } from '../../features/portal/payment-fix.ts';
import { countryName as nameOf, dots, MAP_H, MAP_W } from '../../features/visitors/countries.ts';
import { WORLD } from '@almash/kit/live-map';
import { isoDay } from '@almash/kit/time';
import { replyReach, tasteLine } from '@almash/kit/chat';
import { htmlBlocks } from './site-text.ts';
import { pagePath, suggestHandle, type PersonalPageMine } from '@almash/kit/personal-page/model';
import { fileFacts, filesNote, type FilesNote, type ProjectFile } from '../../features/projects/files.ts';
import { SUGGEST, joinUrl } from '../../features/clients/join.ts';
import { NOT_HERE, TELL_ABOUT, fixLine, fixWhy, sentIntro, stepTitle, type FixLine, type StepFix } from '../../features/projects/step-fix.ts';
import type { MailRow } from '@almash/kit/mail-in/MailList';
import { asideBlocks } from './inbox-view.ts';
import { verifyName } from '@almash/kit/personal-page/domains';

type R = Record<string, unknown>;
export const STAFF = '/staff';
const doc = (title: string, path: string, blocks: Block[], more: Partial<ViewDoc> = {}): ViewDoc => ({ title, path, blocks, ...more });
const tone = (t?: 'hot' | 'warm' | 'ok' | 'muted' | string): Tone | undefined => (t === 'hot' ? 'bad' : t === 'warm' ? 'warn' : t === 'ok' ? 'ok' : undefined);
const intent = (level: string, score?: number) => ({ text: `${level}${score === undefined ? '' : ` ${score}`}`, tone: tone(level === 'hot' ? 'hot' : level === 'warm' ? 'warm' : 'muted') });
const a = (act: string, label: string, params: Act['params'] = {}, kind: Act['kind'] = 'quiet', confirm?: string): Act => ({ act, label, params, kind, ...(confirm ? { confirm } : {}) });
const btn = (x: Act): Block => ({ t: 'button', label: x.label, act: x, kind: x.kind === 'primary' ? 'primary' : 'quiet' });
const go = (label: string, to: string, kind: 'primary' | 'quiet' = 'quiet'): Block => ({ t: 'button', label, to, kind });
const card = (blocks: Array<Block | null | false | undefined>, to?: string): Block => ({ t: 'card', blocks: blocks.filter(Boolean) as Block[], ...(to ? { to } : {}) });
const section = (title: string, blocks: Array<Block | null | false | undefined>): Block => card([{ t: 'h2', text: title }, ...blocks]);
const list = (items: Item[], empty: string, title?: string): Block => ({ t: 'list', items, empty, ...(title ? { title } : {}) });
const form = (id: string, fields: Field[], submit: Act, repeat?: Repeat[]): Block => ({ t: 'form', id, fields, submit, ...(repeat ? { repeat } : {}) });
/** The rows of a form (`line_name_0`, `line_amount_0`, then `line_name_1`): the app shows the used ones and opens the next with a press. */
const rowsOf = (fields: Field[], prefix: string, add: string, used: number): Repeat => {
  const rows: string[][] = [];
  for (const { id } of fields) if (id.startsWith(prefix)) (rows[Number(id.slice(id.lastIndexOf('_') + 1))] ??= []).push(id);
  return { add, open: Math.max(1, used), rows };
};
const kv = (rows: Array<[string, unknown]>): Block => ({ t: 'kv', rows: rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => [k, String(v)]) });
const sel = (id: string, label: string, options: Array<[string, string]>, value?: string): Field => ({ id, kind: 'select', label, value, options: options.map(([v, l]) => ({ value: v, label: l })) });
const txt = (id: string, label: string, o: { value?: string; required?: boolean; hint?: string; kind?: 'text' | 'number' | 'long' | 'email' } = {}): Field => ({ id, kind: o.kind ?? 'text', label, value: o.value, required: o.required, hint: o.hint });
/** Tiles with a link become rows that open their list; the number is the trailing text. */
const tiles = (t: Array<[string, unknown, string?]>): Block[] => {
  const linked = t.filter(([, , to]) => to), plain = t.filter(([, , to]) => !to);
  return [...(plain.length ? [{ t: 'stats', items: plain.map(([label, value]) => ({ label, value: String(value) })) } as Block] : []),
    ...(linked.length ? [list(linked.map(([label, value, to]) => ({ id: `${label}`, title: label, trailing: String(value), to })), '')] : [])];
};
const explorer = (chain: string, hash: string | null): Block | null => { const u = hash ? txUrl(chain, hash) : null; return u ? go(`Transaction ${hash!.slice(0, 12)}...`, u) : null; };
/** Null when the lead belongs to a colleague: the database names it only to a person who may open it. */
const leadLink = (id: string | null): Block | null => (id ? go('Open the lead', `/staff/leads/${id}`) : null);
const countryName = (c: string | null) => (c ? nameOf(c) : c);
const pagesWord = (n: number): string => (n > 0 ? `${n} ${n === 1 ? 'page' : 'pages'}` : '');
const errorNote = (error?: string | null): Block[] => (error ? [{ t: 'note', tone: 'bad', text: error.slice(0, 300) }] : []);

const NAME = /^[a-z_][a-z0-9_]{0,40}$/;
/** The form values and the button's params, as the website's act() would send them (`:int` fields as numbers). */
export function doorParams(body: Record<string, unknown>, ints: string[] = []): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    if (!NAME.test(k) || !(typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null)) continue;
    p[k] = ints.includes(k) && typeof v === 'string' ? (v.trim() === '' ? null : Number.parseInt(v, 10)) : typeof v === 'string' ? v.slice(0, 8000) : v;
  }
  return p;
}

// ---- Today (/staff) --------------------------------------------------------------------------------------------------------------
interface Todo { id: string; kind: string; title: string; detail: string | null; priority: number; due?: string | null; url: string | null; created_at: string; role: string | null }
interface LeadRow { id: string; created_at: string; status: string; name: string | null; project_name: string | null; source: string; stage: string | null; budget_band: string | null; intent_score: number; intent_level: string; why?: string | null; owner_id: string | null; owner_name: string | null; mine: boolean | null; email: string | null; phone: string | null; reply_due_at: string; offer?: LeadOffer | null }
interface SiteAlert { id: string; code: string; severity: string; title: string; detail: string | null; url: string | null; raised_at: string }
interface AlertRow { id: string; code: string; tier: string; title: string; body: string | null; url: string; created_at: string; read_at: string | null }
export interface Today { new_leads: number; pool: number; my_leads: number; open_enquiries: number; live_visitors: number; alerts: { site: SiteAlert[] } }
/** What the page brings: each part is null when it could not be read, and `money` is missing for a role without it. */
export interface TodayIn { role: string; /** a second role the person can switch to (0166) */ other?: string; today: string; counts: Today | null; waiting: { leads: Waiting[]; messages: Waiting[] } | null; todos: Todo[] | null; /** the projects of the list Late, for a role that sees it */ late_projects?: number | null; live: { projects_live: number; milestones_late: number; unread_alerts: number; proposals_out: number | null } | null; money?: Desk | null }
/** A transaction hash or wallet address inside a sentence: its first and last characters. The page the card opens has all of it. */
const brief = (x: string) => x.replace(/\b[A-Za-z0-9]{32,}\b/g, (h) => `${h.slice(0, 8)}...${h.slice(-6)}`);
const todoCard = (d: Todo, extra: string[] = [], late = false): Block => card([
  ...(d.priority === 1 || late ? [{ t: 'badges', items: [...(d.priority === 1 ? [{ text: 'urgent', tone: 'bad' as Tone }] : []), ...(late ? [{ text: 'late', tone: 'bad' as Tone }] : [])] } as Block] : []),
  { t: 'h3', text: d.title }, d.detail ? { t: 'quiet', text: brief(d.detail) } : null, ...extra.map((x): Block => ({ t: 'quiet', text: x })),
  d.url ? go('Open', d.url) : null, btn(a('todo_close', 'Done', { id: d.id })), btn(a('todo_snooze', 'Tomorrow', { id: d.id, days: 1 }))]);
// The website's Today (src/app/staff/page.tsx): what waits for this role first, then its own numbers.
export function today(d: TodayIn): ViewDoc {
  const { role, counts: n, live: l, money: m } = d, tasks = d.todos ?? [];
  const needs = needsFor(role, { today: d.today, waiting: d.waiting, tasks, late_milestones: l?.milestones_late, late_projects: d.late_projects, money: m });
  const waiting = d.waiting ? [...d.waiting.leads, ...d.waiting.messages].sort((x, y) => Date.parse(x.waiting_since) - Date.parse(y.waiting_since)) : [];
  const soon = [...tasks].sort((x, y) => x.priority - y.priority || (x.due ?? '9').localeCompare(y.due ?? '9')).slice(0, 10), [nextLabel, nextTo] = nextFor(role);
  const failed = !n || !d.waiting || !d.todos || !l || m === null, sells = role === 'admin' || role === 'sales';
  return doc('Today', STAFF, [
    ...(failed ? [{ t: 'note', tone: 'warn', text: 'Some of this page could not load just now. Reload it in a moment; the rest of the portal works.' } as Block] : []),
    ...(n?.alerts.site ?? []).map((x): Block => card([{ t: 'note', tone: 'warn', text: `${x.title}. ${x.detail ?? ''}`.trim() }, x.url ? go('Open', x.url) : null])),
    ...(needs.length ? [list(needs.map((x, i) => ({ id: String(i), title: `${x.count} ${x.label}`, to: x.href, ...(x.late ? { badge: { text: 'late', tone: 'bad' as Tone } } : {}) })), '', 'Needs you now')]
      : [section('Needs you now', [{ t: 'quiet', text: 'Nothing waits for you. A good next step:' }, go(nextLabel, nextTo)])]),
    ...(waiting.length ? [list(waiting.slice(0, 5).map((x) => ({ id: `${x.kind}-${x.id}`, title: x.title, detail: [x.kind === 'lead' ? 'Lead' : 'Message', x.who, x.owner ?? 'Open pool'].filter(Boolean).join(', '), badge: { text: waitWords(x.waiting_min), ...(x.late ? { tone: 'bad' as Tone } : {}) }, to: x.url })), '', 'Waiting for an answer'),
      ...(waiting.length > 5 ? [go(`See all ${waiting.length}`, '/staff/unanswered')] : [])] : []),
    { t: 'h2', text: 'To do' },
    ...(soon.length ? soon.map((x) => todoCard(x, [`${x.due ? `Due ${x.due}, opened` : 'Opened'} ${when(x.created_at)}`], Boolean(x.due && x.due < d.today))) : [{ t: 'quiet', text: 'No open tasks.' } as Block]),
    go(tasks.length > 10 ? `See all ${tasks.length}` : 'Add a task', '/staff/tasks'),
    { t: 'h2', text: 'Numbers' },
    ...tiles([
      ...(n && sells ? [['New leads', n.new_leads, '/staff/leads?tab=all&status=new'], ['Open pool', n.pool, '/staff/leads?tab=pool'], ['My leads', n.my_leads, '/staff/leads?tab=mine'], ['Visitors now', n.live_visitors, '/staff/visitors']] as Array<[string, unknown, string]> : []),
      ...(n && role !== 'finance' ? [['Open enquiries', n.open_enquiries, '/staff/enquiries'] as [string, unknown, string]] : []),
      ...(l && l.proposals_out !== null ? [['Proposals out', l.proposals_out, '/staff/enquiries?status=proposal'] as [string, unknown, string]] : []),
      ...(m ? [['Invoices open', m.open_invoices, '/staff/payments'], ['Overdue', m.overdue_invoices, '/staff/payments']] as Array<[string, unknown, string]> : []),
      ...(l ? [['Projects live', l.projects_live, '/staff/projects?status=live'], ['Unread alerts', l.unread_alerts, '/staff/alerts']] as Array<[string, unknown, string]> : [])]),
    ...(d.other ? [section('Your roles', [{ t: 'quiet', text: `You work in ${roleName(role)} now. Pages and alerts follow the role you are in.` }, btn(a('role_switch', `Switch to ${roleName(d.other)}`, { role: d.other }))])] : [])
  ], { pull: [{ id: 'tasks', label: 'Tasks', to: '/staff/tasks' }, { id: 'next', label: nextLabel, to: nextTo }, { id: 'alerts', label: 'Alerts', to: '/staff/alerts' }] });
}

// ---- Activity ------------------------------------------------------------------------------------------------------------------
export function activity(r: { rows: Array<{ id: number; at: string; kind: string; summary: string; url: string | null; actor: string | null }> }): ViewDoc {
  return doc('Activity', '/staff/activity', [list(r.rows.map((x) => ({ id: String(x.id), title: x.summary, detail: [when(x.at), x.actor].filter(Boolean).join(', '), ...(x.url ? { to: x.url } : {}) })), 'Nothing has happened yet.')]);
}

// ---- Academy (kit learn) -------------------------------------------------------------------------------------------------------
interface HomeSection { slug: string; title: string; blurb: string; status: string; best_bps: number | null; lessons: number; questions: number }
export interface AcademyHome { pass_bps: number; gate: boolean; admin: boolean; role: string; paths: Array<{ code: string; title: string; blurb: string; mine: boolean; sections: HomeSection[] }> }
const pctOf = (bps: number) => `${Math.round(bps / 100)}%`;
const STATUS_WORD: Record<string, string> = { passed: 'Passed', open: 'Open', locked: 'Locked' };
export function academy(h: AcademyHome): ViewDoc {
  return doc('Academy', '/staff/academy', [
    { t: 'quiet', text: `Pass mark ${pctOf(h.pass_bps)}.${h.gate ? ' Until your path is passed, only the academy and the guide open.' : ''}` },
    ...h.paths.map((p): Block => card([{ t: 'h2', text: p.title }, ...(p.mine ? [{ t: 'badges', items: [{ text: 'Your path', tone: 'accent' }] } as Block] : []), p.blurb ? { t: 'quiet', text: p.blurb } : null,
      list(p.sections.map((s) => ({ id: s.slug, title: s.title, detail: [s.blurb, `${s.lessons} lessons, ${s.questions} questions`, s.best_bps !== null ? `Best ${pctOf(s.best_bps)}` : ''].filter(Boolean).join('. '),
        badge: { text: STATUS_WORD[s.status] ?? s.status, tone: s.status === 'passed' ? 'ok' : s.status === 'locked' ? undefined : 'accent' }, ...(s.status === 'locked' ? {} : { to: `/staff/academy/${s.slug}` }) })), 'No sections yet.')]))
  ]);
}
interface Scene { caption: string; say?: string; points?: string[]; image?: { src: string; alt: string }; visual?: Visual }
/** The picture of a "See it" scene, drawn by the website, said in blocks the app has. */
function visualBlocks(v: Visual, abs: (src: string) => string): Block[] {
  if (v.kind === 'flow') return [{ t: 'bullets', items: v.steps.map((x, i) => `Step ${i + 1}: ${x.label}`) }];
  if (v.kind === 'icons') return [{ t: 'bullets', items: v.items.map((x) => x.text) }];
  if (v.kind === 'dodont') return v.pairs.flatMap((x): Block[] => [{ t: 'note', tone: 'ok', text: `Do: ${x.do}` }, { t: 'note', tone: 'bad', text: `Do not: ${x.dont}` }]);
  return [{ t: 'image', src: abs(v.src), alt: v.alt, ratio: v.w / v.h }, ...(v.pins?.length ? [{ t: 'bullets', items: v.pins.map((x) => `${x.n}: ${x.label}`) } as Block] : [])];
}
export interface StudySection { slug: string; title: string; blurb: string; status: string; pass_bps: number; lessons: Array<{ id: string; title: string; scenes: Scene[]; seen: boolean }>; questions: Array<{ id: string; prompt: string; options: string[] }>
  last: { score_bps: number; passed: boolean; at: string; correct: number; total: number; results: Array<{ id: string; right: boolean; explain: string }> } | null }
export function study(s: StudySection | null, refused: string | null, site: string, slug: string): ViewDoc {
  if (!s) return doc('Academy', `/staff/academy/${slug}`, [{ t: 'note', tone: 'bad', text: refused ?? 'This section is not open.' }, go('Academy', '/staff/academy')]);
  const abs = (src: string) => (/^https:\/\//.test(src) ? src : `${site}${src.startsWith('/') ? '' : '/'}${src}`);
  return doc(s.title, `/staff/academy/${s.slug}`, [
    s.blurb ? { t: 'quiet', text: s.blurb } : null,
    ...s.lessons.map((l): Block => card([{ t: 'h2', text: l.title }, ...(l.seen ? [{ t: 'badges', items: [{ text: 'Read', tone: 'ok' }] } as Block] : []),
      ...l.scenes.flatMap((sc): Block[] => [...(sc.image ? [{ t: 'image', src: abs(sc.image.src), alt: sc.image.alt } as Block] : []), { t: sc.caption.length > 60 || /[.!?]$/.test(sc.caption) ? 'p' : 'h3', text: sc.caption },
        ...(sc.say ? [{ t: 'p', text: sc.say } as Block] : []), ...(sc.points?.length ? [{ t: 'bullets', items: sc.points } as Block] : []), ...(sc.visual ? visualBlocks(sc.visual, abs) : [])]),
      l.seen ? null : btn(a('seen', 'I have read this', { lesson: l.id }))])),
    ...(s.last ? [{ t: 'note', tone: s.last.passed ? 'ok' : 'warn', text: `Last try ${when(s.last.at)}: ${s.last.correct} of ${s.last.total} (${pctOf(s.last.score_bps)}). ${s.last.passed ? 'Passed.' : `The pass mark is ${pctOf(s.pass_bps)}.`}` } as Block,
      ...s.last.results.filter((x) => !x.right && x.explain).map((x): Block => ({ t: 'quiet', text: x.explain }))] : []),
    s.questions.length ? section('Quiz', [form('quiz', s.questions.map((q, i) => ({ id: `q${i}`, kind: 'select' as const, label: q.prompt, required: true, options: q.options.map((o, j) => ({ value: String(j), label: o })) })),
      a('quiz', 'Send my answers', { slug: s.slug, total: s.questions.length }, 'primary'))]) : null
  ].filter(Boolean) as Block[]);
}

// ---- Accounting (kit ledger tables) --------------------------------------------------------------------------------------------
export interface LedgerTable { title: string; head: string[]; rows: string[][] }
/** A table as rows: the first filled cell is the title, the last is the trailing value, the rest are "Head: value". */
export function tableRows(t: LedgerTable): Item[] {
  return t.rows.map((r, i) => {
    const first = r.findIndex((c) => c !== '');
    const last = r.length - 1;
    const named = first === 0 && t.head[1] === 'Name' && last > 1;   // an account's code and name are one title
    const middle = r.map((c, j) => (j > first && j < last && c && !(named && j === 1) ? `${t.head[j] ? `${t.head[j]}: ` : ''}${c}` : '')).filter(Boolean);
    return { id: String(i), title: named ? [r[0], r[1]].filter(Boolean).join(' ') : r[first] ?? '', ...(middle.length ? { detail: middle.join(', ') } : {}), ...(last > first ? { trailing: r[last] ?? '' } : {}) };
  });
}
export interface Accounting { d: R | null; error: string; view: string; views: Record<string, string>; tables: LedgerTable[]; account?: string }
export function accounting(x: Accounting): ViewDoc {
  const { d, view } = x;
  const P = '/staff/accounting';
  const from = String(d?.from ?? ''), to = String(d?.to ?? '');
  const qs = (k: string) => `${P}?${new URLSearchParams({ view: k, from, to })}`;
  const accounts = Array.isArray(d?.accounts) ? (d.accounts as Array<{ code: string; name: string }>) : [];
  const periods = Array.isArray(d?.periods) ? (d.periods as Array<{ month: string; closed_at: string; by: string | null }>) : [];
  const asOf = view === 'tb' || view === 'bs';
  const acct: Array<[string, string]> = [['', 'None'], ...accounts.map((c): [string, string] => [c.code, `${c.code} ${c.name}`])];
  return doc('Accounting', P, [
    { t: 'quiet', text: `Every payment and refund is posted within a minute. Amounts are in ${String(d?.currency ?? 'CAD')}; a USD payment is booked at the rate in Settings, Accounting. Dates are Toronto dates.` },
    ...(Number(d?.waiting ?? 0) > 0 && d ? [{ t: 'note', tone: 'warn', text: `${d.waiting} ${Number(d.waiting) === 1 ? 'payment or refund is' : 'payments and refunds are'} not in the books yet. ${d.no_rate ? 'The USD to CAD rate is missing: an Admin sets it in Settings, Accounting.' : 'They enter within a minute. If this line stays, look in Tasks.'}` } as Block] : []),
    { t: 'chips', items: Object.entries(x.views).map(([k, label]) => ({ label, to: qs(k), on: k === view })) },
    form('range', [...(asOf ? [] : [{ id: 'from', kind: 'date' as const, label: 'From', value: from }]), { id: 'to', kind: 'date', label: asOf ? 'As of' : 'To', value: to },
      ...(view === 'gl' ? [txt('account', 'Account (blank: all)', { value: x.account ?? '', kind: 'number', hint: '2100' })] : [])], a('show', 'Show', { view }, 'primary')),
    ...(d ? (['csv', 'pdf'] as const).map((f) => btn(a('file', `Download ${f.toUpperCase()}`, { kind: 'ledger', view, format: f, from, to, ...(x.account ? { account: x.account } : {}) }))) : []),
    ...errorNote(x.error),
    ...(d && view === 'journal' && Number(d.problems) > 0 ? [{ t: 'note', tone: 'warn', text: `${Number(d.problems)} money events could not be posted. They are on the to do list.` } as Block] : []),
    ...x.tables.map((t) => section(t.title, [list(tableRows(t), 'Nothing in this period.')])),
    ...(d && view === 'journal' ? [
      section('Write a manual entry', [{ t: 'quiet', text: 'For what the site does not post itself: wallet or bank fees, GST/HST paid on bills (account 1300), a remittance to the CRA, an opening balance. Debits must equal credits. Entries are never changed; reverse one instead.' },
        form('entry', [{ id: 'posted_on', kind: 'date', label: 'Date' }, txt('memo', 'What it is for', { required: true }), txt('ref', 'Reference (optional)'),
          ...[1, 2, 3, 4].flatMap((i): Field[] => [sel(`account_${i}`, `Account ${i}`, acct, ''), txt(`debit_${i}`, `Debit ${i}`, { kind: 'number' }), txt(`credit_${i}`, `Credit ${i}`, { kind: 'number' })])],
          a('ledger_entry', 'Post the entry', {}, 'primary'))]),
      section('Reverse a manual entry', [form('reverse', [txt('id', 'Entry number', { required: true, kind: 'number' })], a('ledger_entry', 'Reverse it', { action: 'reverse' }))]),
      section('Close a month', [{ t: 'quiet', text: 'A closed month takes no manual entries; anything the site posts for it lands on the first open day after. Finance closes a month once the wallet and bank records match; only an Admin reopens one.' },
        form('close', [{ id: 'month', kind: 'date', label: 'Any day in the month', required: true }], a('ledger_period', 'Close the month', {}, 'primary')),
        list(periods.map((p) => ({ id: p.month, title: String(p.month).slice(0, 7), detail: `Closed ${isoDay(p.closed_at)}${p.by ? `, ${p.by}` : ''}` })), 'No month is closed yet.'),
        periods.length ? form('reopen', [sel('month', 'Month to reopen', periods.map((p): [string, string] => [p.month, String(p.month).slice(0, 7)]), periods[0]?.month)], a('ledger_period', 'Reopen (Admin)', { action: 'reopen' })) : null])
    ] : [])
  ]);
}

// ---- Alerts --------------------------------------------------------------------------------------------------------------------
export interface AlertPrefs { prefs: { quiet_on: boolean; quiet_from: number; quiet_until: number; focus_until: string | null } | null; emails?: { evening_digest: boolean; weekly_digest: boolean; calendar_invites: boolean } | null; evening_hour: number; digest_hour: number; held: number; timezone: string; rules: Array<{ rule: string; label: string; tier: string; enabled: boolean; hint: string | null }> }
export function alerts(r: { rows: AlertRow[]; site: SiteAlert[]; unread: number }, pr: AlertPrefs, halfHours: number[], clock: (m: number) => string): ViewDoc {
  const prefs = pr.prefs ?? { quiet_on: true, quiet_from: 1260, quiet_until: 480, focus_until: null };
  const hours = halfHours.map((m): [string, string] => [String(m), clock(m)]);
  return doc('Alerts', '/staff/alerts', [
    list(r.site.map((x) => ({ id: x.id, title: x.title, detail: [x.detail, when(x.raised_at)].filter(Boolean).join(', '), badge: { text: x.severity, tone: x.severity === 'critical' ? 'bad' : 'warn' }, ...(x.url ? { to: x.url } : {}) })), 'The site is healthy.', 'Site alerts'),
    list(r.rows.map((x) => ({ id: x.id, title: x.title, detail: [x.body, when(x.created_at)].filter(Boolean).join(', '), ...(x.tier === 'urgent' ? { badge: { text: 'urgent', tone: 'bad' as Tone } } : x.read_at ? {} : { badge: { text: 'new', tone: 'accent' as Tone } }), to: x.url })), 'No alerts yet.', 'My alerts'),
    r.unread ? btn(a('alert_read', 'Mark all read')) : null,
    section('Emails I asked for', [{ t: 'quiet', text: 'The daily digest comes every morning. These are extra, and come only when there is something to say.' },
      form('my-emails', [{ id: 'evening_digest', kind: 'switch', label: `Evening digest: what is still open from today, at ${clock(pr.evening_hour * 60)}`, value: pr.emails?.evening_digest ?? false }, { id: 'weekly_digest', kind: 'switch', label: `Weekly digest: last week in numbers, Monday at ${clock(pr.digest_hour * 60)}`, value: pr.emails?.weekly_digest ?? false }, { id: 'calendar_invites', kind: 'switch', label: 'Calendar invitations: each new milestone and start of a project you lead', value: pr.emails?.calendar_invites ?? false }], a('my_emails_save', 'Save', {}, 'primary'))]),
    section('My quiet hours', [
      { t: 'quiet', text: `During quiet hours ordinary alerts wait and show when the hours end. Urgent alerts always show at once. Times are ${pr.timezone.replace(/_/g, ' ')} time.${pr.held ? ` ${pr.held} alert${pr.held === 1 ? ' is' : 's are'} waiting now.` : ''}${prefs.focus_until ? ` Focus time is on until ${stop(when(prefs.focus_until))}` : ''}` },
      form('quiet', [{ id: 'quiet_on', kind: 'switch', label: 'Quiet hours on', value: prefs.quiet_on }, sel('quiet_from', 'From', hours, String(prefs.quiet_from)), sel('quiet_until', 'Until', hours, String(prefs.quiet_until)),
        sel('focus_minutes', 'Focus time (hold ordinary alerts now)', [['0', 'Off'], ['30', '30 minutes'], ['60', '1 hour'], ['120', '2 hours'], ['240', '4 hours']], '0')], a('alert_prefs_save', 'Save', {}, 'primary')),
      list(pr.rules.map((x) => ({ id: x.rule, title: x.label, detail: [x.hint, x.tier === 'urgent' ? 'Urgent: always at once' : x.tier === 'digest' ? 'Quiet: listed, no badge rush' : 'Ordinary: waits for quiet hours'].filter(Boolean).join('. '), trailing: x.enabled ? 'On' : 'Off' })), '', 'Alerts for my role')
    ]),
    section('Report a problem', [{ t: 'quiet', text: 'See the problems you reported and where each one stands.' }, go('See your reports', '/staff/bug-reports')])
  ].filter(Boolean) as Block[], { live: 10 });
}

// ---- Approvals -----------------------------------------------------------------------------------------------------------------
export interface Approval { id: string; project_id: string | null; url: string; number: string; client_name: string; amount_cents: number; currency: string; reason: string; credit?: boolean; owes_cents?: number; status: string; asked_by: string; mine: boolean; decided_by: string | null
  created_at: string; coin: string; chain: string; to_address: string; tx_hash: string | null; sent_by: string | null; sent_at: string | null }
export function approvals(r: { rows: Approval[] }, role: string): ViewDoc {
  const money_ = ['admin', 'finance'].includes(role);
  return doc('Approvals and refunds', '/staff/approvals', [
    { t: 'quiet', text: 'Check the address with the client before sending. A crypto transfer cannot be called back.' },
    ...(r.rows.length ? r.rows.map((x): Block => card([
      { t: 'h3', text: `${money(x.amount_cents, x.currency)} in ${x.coin}` },
      { t: 'badges', items: [{ text: `${x.status === 'approved' ? 'approved, to send' : x.status === 'done' ? 'sent' : x.status}${x.decided_by ? `, ${x.decided_by}` : ''}`, tone: x.status === 'waiting' || x.status === 'approved' ? 'bad' : x.status === 'done' ? 'ok' : undefined }] },
      kv([['Asked', when(x.created_at)], [x.project_id ? 'Project' : 'Invoice', x.number], ['Client', x.client_name], ['Send to', `${x.to_address} (${chainName(x.chain)})`], ['Reason', x.reason], ['Asked by', x.asked_by]]),
      ...(refundLine(x) ? [{ t: 'note', tone: 'warn', text: refundLine(x)! } as Block] : []),
      go(x.project_id ? 'Open the project' : 'Open the invoice', x.url),
      ...(x.status === 'waiting' && role === 'admin' ? (x.mine ? [{ t: 'quiet', text: 'Another Admin decides' } as Block]
        : [btn(a('refund_decide', 'Approve', { id: x.id, approve: 'true' }, 'primary', 'Approve this refund?')), btn(a('refund_decide', 'Decline', { id: x.id, approve: 'false' }))])
        : x.status === 'approved' && money_ ? [form(`sent-${x.id}`, [txt('tx_hash', 'Transaction hash'), txt('units', `${x.coin} sent`, { kind: 'number' })], a('refund_sent', 'Mark sent', { id: x.id }))]
        : x.tx_hash ? [explorer(x.chain, x.tx_hash) ?? { t: 'quiet', text: x.tx_hash } as Block, ...(x.sent_by ? [{ t: 'quiet', text: `Sent by ${x.sent_by}` } as Block] : [])] : [])
    ])) : [{ t: 'quiet', text: 'No refunds asked.' } as Block])
  ]);
}

// ---- Bug reports ---------------------------------------------------------------------------------------------------------------
/** The same words as src/features/portal/bugs.tsx (a test keeps them equal). */
export const BUG_STATUS = { new: 'New', triaged: 'Triaged', fixed: 'Fixed', wont_fix: "Won't fix" } as const;
export const BUG_SEV = { blocks_work: 'Blocks work', annoying: 'Annoying', cosmetic: 'Cosmetic' } as const;
export interface Bug { id: string; number: string; status: keyof typeof BUG_STATUS; severity: keyof typeof BUG_SEV; portal: string; page_path: string; happened: string; created_at: string; fixed_in: string | null; screenshot_count: number; reporter: { id: string; name: string } | null
  expected?: string | null; steps?: string | null; screenshots?: Array<{ path: string }>; admin_notes?: string | null }
const sevTone = (s: string): Tone | undefined => (s === 'blocks_work' ? 'bad' : s === 'annoying' ? 'warn' : undefined);
export function bugReports(r: { reports: Bug[]; counts: Record<string, number> }, st: string): ViewDoc {
  return doc('Bug reports', '/staff/bug-reports', [
    list((['new', 'triaged', 'fixed', 'wont_fix'] as const).map((k) => ({ id: k, title: BUG_STATUS[k], trailing: String(r.counts[k] ?? 0), to: `/staff/bug-reports?status=${k}` })), ''),
    { t: 'quiet', text: `Showing ${st === 'open' ? 'new and triaged' : st.replace('_', ' ')} reports.` },
    ...(st === 'open' ? [] : [go('Show open ones', '/staff/bug-reports')]),
    list(r.reports.map((b) => ({ id: b.id, title: `${b.number}: ${b.happened}`, detail: [BUG_STATUS[b.status], b.page_path, b.reporter?.name, when(b.created_at)].filter(Boolean).join(', '), badge: { text: BUG_SEV[b.severity], tone: sevTone(b.severity) }, to: `/staff/bug-reports/${b.id}` })), 'No reports here.'),
    section('Report a problem', [{ t: 'quiet', text: 'Tell us what went wrong. Pictures help: take a screenshot first. On an iPhone, save it to Files so you can pick it here.' }, form('report', [
      txt('happened', 'What happened (at least 30 characters)', { kind: 'long', required: true }), txt('expected', 'What you expected (optional)', { kind: 'long' }), txt('steps', 'How to make it happen again (optional)', { kind: 'long' }), txt('screen', 'Which screen (optional)', { hint: 'For example Projects' }),
      { ...sel('severity', 'How bad is it', [['blocks_work', 'Blocks my work'], ['annoying', 'Annoying'], ['cosmetic', 'Cosmetic']], 'annoying'), required: true } as Field,
      ...[1, 2, 3].map((n): Field => ({ id: `picture_${n}`, kind: 'file', label: `Picture ${n} (optional)`, accept: 'image/*', maxBytes: 5 * 1024 * 1024 }))], a('report', 'Send the report', {}, 'primary'))])
  ], { pull: [{ id: 'open', label: 'Open', to: '/staff/bug-reports' }, { id: 'fixed', label: 'Fixed', to: '/staff/bug-reports?status=fixed' }] });
}
/** `shots`: signed links to the report's pictures (made on the server, 5 minutes), in order. */
export function bugReport(b: Bug, shots: string[] = []): ViewDoc {
  return doc(`${b.number}: ${BUG_SEV[b.severity].toLowerCase()}`, `/staff/bug-reports/${b.id}`, [card([
    { t: 'badges', items: [{ text: BUG_SEV[b.severity], tone: sevTone(b.severity) }, { text: BUG_STATUS[b.status], tone: b.status === 'fixed' ? 'ok' : undefined }, { text: b.portal }, ...(b.fixed_in ? [{ text: `fixed in ${b.fixed_in}`, tone: 'ok' as Tone }] : [])] },
    { t: 'quiet', text: `Sent ${when(b.created_at)} by ${b.reporter?.name ?? 'someone who has left'} on ${b.page_path}` },
    { t: 'h3', text: 'What happened' }, { t: 'p', text: b.happened },
    ...(b.expected ? [{ t: 'h3', text: 'What was expected' } as Block, { t: 'p', text: b.expected } as Block] : []),
    ...(b.steps ? [{ t: 'h3', text: 'Steps' } as Block, { t: 'p', text: b.steps } as Block] : []),
    ...shots.map((src, i): Block => ({ t: 'image', src, alt: `Picture ${i + 1} of ${b.number}`, fit: 'contain' })),
    ...(b.admin_notes ? [{ t: 'h3', text: 'Notes from the Admin' } as Block, { t: 'p', text: b.admin_notes } as Block] : [])
  ])]);
}

// ---- Live chat (kit chat staffAction) ------------------------------------------------------------------------------------------
const CHAT_WORDS: Record<string, string> = { ai: 'Assistant', waiting: 'Waiting for a person', human: 'With a person', closed: 'Closed' };
export interface ChatRow { id: string; number: string; status: string; name: string | null; last_body: string | null; unread: number; needs_reply: boolean }
export interface ChatThread { id: string; number: string; status: string; name: string | null; email: string | null; phone: string | null; page: string | null; reason: string | null; tastes?: Array<{ name: string; liked: boolean }>; email_stopped?: boolean; visitor_online: boolean; visitor_typing: boolean
  messages: Array<{ id: number; sender: string; body: string; staff: string | null; staff_only: boolean }> }
export function chat(rows: ChatRow[], filter: string, thread: ChatThread | null, error?: string): ViewDoc {
  const head: Block[] = [{ t: 'quiet', text: 'Visitors who chat with the assistant, and the ones waiting for a person. Take a chat to answer it; a note is never shown to the visitor.' }];
  if (thread) {
    const t = thread;
    return doc(`${t.name ?? t.number}`, `/staff/chat?id=${t.id}`, [
      { t: 'badges', items: [{ text: CHAT_WORDS[t.status] ?? t.status, tone: t.status === 'waiting' ? 'bad' : t.status === 'human' ? 'ok' : undefined }] },
      { t: 'quiet', text: `${[t.email, t.phone, t.page].filter(Boolean).join(', ') || 'No contact yet'}${t.visitor_online ? ', on the site now' : ''}` },
      ...(t.reason ? [{ t: 'quiet', text: `Handed over: ${t.reason}` } as Block] : []),
      ...(tasteLine(t.tastes) ? [{ t: 'p', text: tasteLine(t.tastes) } as Block] : []),
      ...(t.status !== 'human' && t.status !== 'closed' ? [btn(a('take', 'Take this chat', { id: t.id }, 'primary'))] : []),
      ...(t.status === 'human' ? [btn(a('release', 'Hand back', { id: t.id }))] : []),
      t.status !== 'closed' ? btn(a('close', 'Close', { id: t.id })) : btn(a('reopen', 'Reopen', { id: t.id })),
      ...errorNote(error),
      ...t.messages.map((m): Block => card([{ t: m.sender === 'visitor' ? 'p' : 'quiet', text: `${m.staff_only ? 'Staff only: ' : ''}${m.sender === 'staff' && m.staff ? `${m.staff}: ` : m.sender === 'visitor' ? 'Visitor: ' : m.sender === 'ai' ? 'Assistant: ' : ''}${m.body}` }])),
      ...(t.visitor_typing ? [{ t: 'quiet', text: 'The visitor is typing...' } as Block] : []),
      ...(t.status !== 'closed' ? [{ t: replyReach(t).ok ? 'quiet' : 'p', text: replyReach(t).text } as Block, form('reply', [txt('body', 'Reply to the visitor', { kind: 'long', required: true }), { id: 'note', kind: 'switch', label: 'Staff-only note', value: false }], a('send', 'Send', { id: t.id }, 'primary'))] : [])
    ], { live: 4 });
  }
  return doc('Live chat', '/staff/chat', [...head,
    { t: 'chips', items: ['open', 'waiting', 'mine', 'closed'].map((f) => ({ label: f === 'mine' ? 'Mine' : f[0]!.toUpperCase() + f.slice(1), to: `/staff/chat?status=${f}`, on: f === filter })) },
    ...errorNote(error),
    list(rows.map((r) => ({ id: r.id, title: r.name ?? r.number, detail: [CHAT_WORDS[r.status] ?? r.status, r.last_body].filter(Boolean).join(', '), ...(r.unread > 0 ? { badge: { text: String(r.unread), tone: 'bad' as Tone } } : {}), to: `/staff/chat?id=${r.id}` })), 'No chats here.')
  ], { live: 4, pull: ['open', 'waiting', 'mine', 'closed'].map((f): PullAct => ({ id: f, label: f === 'mine' ? 'Mine' : f[0]!.toUpperCase() + f.slice(1), to: `/staff/chat?status=${f}` })) });
}

/** Sales and Admins write to leads, enquiries, proposals and partners; the others read them. */
const sells = (role: string): boolean => role === 'admin' || role === 'sales';

// ---- Enquiries -----------------------------------------------------------------------------------------------------------------
export const ENQUIRY_STATUSES = ['new', 'reviewing', 'proposal', 'won', 'lost', 'cancelled'];
export interface Enq { id: string; number: string; status: string; project_name: string; stage: string | null; budget_band: string | null; chain: string | null; services: string[]; created_at: string; lead_id: string | null; assignee_name: string | null; may: boolean }
export function enquiries(r: { rows: Enq[] }, status = ''): ViewDoc {
  return doc('Enquiries', status ? `/staff/enquiries?status=${status}` : '/staff/enquiries', [
    { t: 'chips', items: ['', ...ENQUIRY_STATUSES].map((s) => ({ label: s ? s[0]!.toUpperCase() + s.slice(1) : 'All', to: s ? `/staff/enquiries?status=${s}` : '/staff/enquiries', on: s === status })) },
    ...(r.rows.length ? r.rows.map((e) => card([
    { t: 'h3', text: `${e.number} ${e.project_name}` }, { t: 'badges', items: [{ text: e.status, tone: e.status === 'won' ? 'ok' : undefined }] },
    kv([['Stage', e.stage], ['Budget', e.budget_band], ['Chain', e.chain], ['Received', when(e.created_at)], ['Owner', e.assignee_name ?? 'Open pool']]),
    leadLink(e.lead_id), go('Proposal', `/staff/proposals/${e.id}`),
    !e.may ? null : form(`status-${e.id}`, [sel('status', `Status of ${e.number}`, ENQUIRY_STATUSES.map((s): [string, string] => [s, s]), e.status)], a('enquiry_status', 'Save', { id: e.id }))
  ])) : [{ t: 'quiet', text: `${status ? `No enquiry has the status ${status}.` : 'No enquiries yet.'} They appear here the moment a visitor sends the form.` } as Block])], { search: false });
}

// ---- Guide (kit learn) ---------------------------------------------------------------------------------------------------------
export interface GuideRead { portal: string; title: string; blurb: string; sections: Array<{ slug: string; kind: string; title: string; blurb: string; html: string }> }
export function guide(guides: GuideRead[], portal?: string): ViewDoc {
  const shown = portal ? guides.filter((g) => g.portal === portal) : guides;
  return doc('Guide', `/staff/guide${portal ? `?portal=${encodeURIComponent(portal)}` : ''}`, [
    ...(guides.length > 1 ? [{ t: 'chips', items: [{ label: 'All', to: '/staff/guide', on: !portal }, ...guides.map((g) => ({ label: g.title, to: `/staff/guide?portal=${encodeURIComponent(g.portal)}`, on: g.portal === portal }))] } as Block] : []),
    ...(shown.length ? shown.flatMap((g): Block[] => [{ t: 'h2', text: g.title }, ...(g.blurb ? [{ t: 'quiet', text: g.blurb } as Block] : []),
      ...g.sections.map((s): Block => card([{ t: 'h3', text: s.title }, ...(s.blurb ? [{ t: 'quiet', text: s.blurb } as Block] : []), ...htmlBlocks(s.html)]))]) : [{ t: 'quiet', text: 'No guide yet.' } as Block])
  ]);
}

// ---- Leads ---------------------------------------------------------------------------------------------------------------------
const leadTitle = (l: { project_name: string | null; source: string }) => l.project_name ?? (l.source === 'missed_call' ? 'Missed call' : l.source === 'unfinished_form' ? 'Unfinished form' : 'Lead');
export function leadsTab(q: { tab?: string | null; status?: string | null }): 'pool' | 'mine' | 'all' | 'quiet' | 'aside' { return q.tab === 'mine' || q.tab === 'all' || q.tab === 'quiet' || q.tab === 'aside' ? q.tab : q.status ? 'all' : 'pool'; }
export interface Quiet { days: number; rows: Array<{ id: string; name: string | null; project_name: string | null; email: string; last_contact_at: string; owner: string | null }> }
const leadTabs = (role: string): Array<[string, string]> => [['pool', 'Open pool'], ['mine', 'My leads'], ['all', 'All leads'], ...(role === 'admin' || role === 'sales' ? [['quiet', 'Gone quiet'], ['aside', 'Set aside']] as Array<[string, string]> : [])];
/** Leads we wrote to who never answered: tick and send one short email. The switches arrive as one comma list, as on the website. */
export function leadsQuiet(r: Quiet, role = 'admin'): ViewDoc {
  return doc('Leads', '/staff/leads', [
    { t: 'chips', items: leadTabs(role).map(([id, label]) => ({ label, to: `/staff/leads?tab=${id}`, on: id === 'quiet' })) },
    ...(r.rows.length ? [{ t: 'quiet', text: 'Look for their answer in the inbox and in the desk mailbox first, then switch on who to write to.' } as Block] : []),
    r.rows.length ? form('quiet', r.rows.map((l): Field => ({ id: `lead:${l.id}`, kind: 'switch', label: [l.project_name, l.name, l.email, `last email ${when(l.last_contact_at)}`, l.owner].filter(Boolean).join(', '), value: false })), a('leads_follow_up', 'Send: are you still planning it?', {}, 'primary', 'Send one email to each lead that is ticked?'))
      : { t: 'quiet', text: `No lead has been quiet for ${r.days} days or more.` }
  ]);
}
/** Emails that need no answer, each with the reason; one from a customer is passed on. */
export const leadsAside = (rows: MailRow[], role: string): ViewDoc => doc('Leads', '/staff/leads', [
  { t: 'chips', items: leadTabs(role).map(([id, label]) => ({ label, to: `/staff/leads?tab=${id}`, on: id === 'aside' })) }, ...asideBlocks(rows)]);
export const quietIds = (b: Record<string, unknown>) => ({ ids: Object.keys(b).filter((k) => k.startsWith('lead:') && (b[k] === true || b[k] === 'true' || b[k] === 'on')).map((k) => k.slice(5)).join(',') });
export function leads(r: { rows: LeadRow[]; pool: number; waves?: Waves | null }, tab: 'pool' | 'mine' | 'all', role = 'admin'): ViewDoc {
  const TABS = leadTabs(role);
  return doc('Leads', '/staff/leads', [
    { t: 'chips', items: TABS.map(([id, label]) => ({ label: `${label}${id === 'pool' ? ` (${r.pool})` : ''}`, to: `/staff/leads?tab=${id}`, on: tab === id })) },
    ...(r.rows.length ? r.rows.map((l) => card([{ t: 'h3', text: leadTitle(l) },
      { t: 'badges', items: [intent(l.intent_level, l.intent_score), { text: l.status, tone: l.status === 'won' ? 'ok' : undefined }] },
      kv([['Contact', [l.name, l.email ?? l.phone].filter(Boolean).join(', ')], ['Stage', l.stage], ['Budget', l.budget_band], ['Why this score', l.why], ['Received', when(l.created_at)], ['Owner', l.owner_id ? (l.mine ? 'You' : l.owner_name) : 'Open pool']]), l.offer ? { t: 'note', tone: 'accent', text: offerLine(l.offer, when) } : null,
      l.owner_id || !canClaim(role, l.status) ? null : btn(a('lead_claim', 'Claim', { id: l.id }, 'primary'))], `/staff/leads/${l.id}`))
      : [{ t: 'quiet', text: tab === 'pool' ? 'The pool is empty. New enquiries land here first.' : 'No leads in this list yet.' } as Block]),
    ...(r.waves && tab === 'pool' ? [section('Who new leads are offered to', [{ t: 'quiet', text: `A new lead goes to one person in Sales first, for ${r.waves.minutes} minutes, then to the next. Nobody gets one while they are away or in their quiet hours.` },
      ...r.waves.people.map((p): Block => p.away_until ? btn(a('lead_away', `${p.me ? 'You are' : `${p.name} is`} away until the end of ${longDate(p.away_until)}: back again`, { staff_id: p.id })) : form(`away-${p.id}`, [{ id: 'last_day', kind: 'date', label: 'Last day away', required: true }], a('lead_away', p.me ? 'I am away' : `${p.name} is away`, { staff_id: p.id })))])] : [])
  ], { pull: TABS.map(([id, label]): PullAct => ({ id, label, to: `/staff/leads?tab=${id}` })).concat(role === 'admin' || role === 'sales' ? [{ id: 'origins', label: 'Lead origins', to: '/staff/leads/origins' }] : []) });
}
export interface Lead extends LeadRow { hot?: string | null; telegram: string | null; form: string; chain: string | null; services: string[]; claimed_at: string | null; first_reply_at: string | null; next_step: string | null; country: string | null
  phone_unlocked?: boolean; phone_ask_open?: boolean; phone_unlocks?: Array<{ staff_id: string; name: string; since: string; by: string | null; reason: string | null }> | null; phone_people?: Array<{ id: string; name: string }> | null
  message: string | null; timeline: string | null; launch_date: string | null; links: string | null; heard_from: string | null; referrer: string | null; utm: Record<string, string>; outcome_reason: string | null
  enquiries: Array<{ id: string; number: string; status: string; created_at: string; plan?: { tool: string; title: string; lines: string[]; query: string } | null }>; notes: Array<{ id: string; body: string; at: string; author: string | null }>; visits: Array<{ at: string; kind: string; path: string }> }
export const LEAD_STATUSES = ['contacted', 'qualified', 'quoted', 'won', 'lost', 'spam'];
export function lead(l: Lead, role = 'admin'): ViewDoc {
  const seller = role === 'admin' || role === 'sales'; // notes and visits are for Sales and Admin (0160)
  const id = l.id;
  const number = /^\+[0-9]{8,15}$/.test(l.phone ?? '');
  const facts: Array<[string, unknown]> = [['Name', l.name], ['Email', l.email], ['Phone', l.phone], ['Telegram', l.telegram], ['Stage', l.stage], ['Budget', l.budget_band], ['Chain', l.chain], ['Launch date', l.launch_date], ['Timeline', l.timeline],
    ['Services', (l.services ?? []).join(', ')], ['Links', l.links], ['Heard from', l.heard_from], ['Country', countryName(l.country)], ['Form', l.form], ['Source', [l.utm?.source, l.referrer].filter(Boolean).join(' / ') || l.source], ['Why this score', l.why], ['Why now', l.hot], ['Next step', l.next_step]];
  const unlocks = l.phone_unlocks ?? [];
  return doc(leadTitle(l), `/staff/leads/${id}`, [
    { t: 'badges', items: [{ text: l.status, tone: l.status === 'won' ? 'ok' : undefined }, intent(l.intent_level, l.intent_score)] },
    l.source === 'unfinished_form' && !['won', 'lost', 'spam'].includes(l.status) ? { t: 'p', text: 'They left their contact in a form and did not send it. Reach out once: say who you are, ask if something was unclear, and offer to finish it with them.' } : null,
    section('Owner', [{ t: 'quiet', text: `${l.owner_id ? `${l.mine ? 'You' : l.owner_name}${l.claimed_at ? ` since ${stop(when(l.claimed_at))}` : '.'}` : 'In the open pool. Contact details show in full once the lead is yours.'} First reply due ${when(l.reply_due_at)}${l.first_reply_at ? `, sent ${stop(when(l.first_reply_at))}` : '.'}`.replaceAll('m..', 'm.') },
      l.offer ? { t: 'note', tone: 'accent', text: offerLine(l.offer, when) } : null,
      l.owner_id ? (l.mine ? btn(a('lead_release', 'Release to the pool', { id })) : null) : !canClaim(role, l.status) ? null : btn(a('lead_claim', 'Claim this lead', { id }, 'primary')),
      l.mine ? btn(a('lead_hold', 'I am with this lead: hold 10 minutes', { id, minutes: 10 })) : null]),
    l.source !== 'unfinished_form' && (role === 'admin' || (role === 'sales' && (!l.owner_id || l.mine))) ? go('Open in the inbox', `/staff/inbox?c=lead:${id}`) : null,
    section('Details', [kv(facts), l.message ? { t: 'p', text: l.message } : null]),
    l.email && (l.mine || role === 'admin') ? section(`Email ${l.email}`, [form('email', [txt('subject', 'Subject', { required: true }), txt('body', 'Message', { kind: 'long', required: true })], a('lead_email', 'Send email', { id }, 'primary'))]) : null,
    l.email && (l.mine || role === 'admin') && canAnswer(l) ? section('Answer the enquiry', [form('ask', [txt('body', 'Your question', { kind: 'long', required: true, hint: 'They answer it on their request page' })], a('enquiry_answer', 'Ask for more details', { id, do: 'ask' }, 'primary')),
      form('decline', [txt('body', 'Why we decline', { kind: 'long', required: true, hint: 'They read this' })], a('enquiry_answer', 'Decline by email', { id, do: 'decline' }, 'quiet', 'Send this and close the lead?'))]) : null,
    l.email && (l.mine || role === 'admin') && unfinished(l) ? section('Help them finish', [btn(a('lead_finish_link', 'Send the link to finish', { id }, 'primary'))]) : null,
    !number && l.phone && !l.phone_people ? section('Phone', [l.phone_ask_open ? { t: 'quiet', text: 'You asked an Admin to show the number.' } : btn(a('lead_phone_ask', 'Ask an Admin to show the number', { id }))]) : null,
    l.phone && l.phone_people ? section('Who sees the phone', [{ t: 'quiet', text: "Sales see a lead's contact in full only on a lead they hold. Show the number to one person here; it is hidden again by itself when the lead goes to someone else." },
      ...unlocks.flatMap((u): Block[] => [{ t: 'quiet', text: `Shown to ${u.name} since ${when(u.since)}${u.by ? ` by ${u.by}` : ''}${u.reason ? `: ${u.reason}` : ''}` }, btn(a('lead_phone_hide', 'Hide it again', { id, to: u.staff_id }))]),
      ...l.phone_people.filter((p) => !unlocks.some((u) => u.staff_id === p.id)).map((p) => form(`unlock-${p.id}`, [txt('reason', 'Reason (optional)')], a('lead_phone_unlock', `Show the phone to ${p.name}`, { id, to: p.id }, 'primary')))]) : null,
    section('Update status', [!l.mine && role !== 'admin' ? { t: 'quiet', text: canClaim(role, l.status) && !l.owner_id ? 'Claim this lead to change its status.' : 'The person who holds this lead or an Admin changes its status.' } : form('status', [sel('status', 'Status', LEAD_STATUSES.map((s): [string, string] => [s, s]), LEAD_STATUSES.includes(l.status) ? l.status : 'contacted'), txt('reason', 'Reason (needed for lost)')], a('lead_status', 'Save status', { id }, 'primary'))]),
    seller ? section('Notes', [form('note', [txt('body', 'Note', { kind: 'long', required: true, hint: 'What was said, what happens next' }), txt('next_step', 'Next step (optional)')], a('lead_note', 'Add note', { id }, 'primary')),
      list(l.notes.map((n) => ({ id: n.id, title: n.body, detail: [when(n.at), n.author].filter(Boolean).join(' ') })), 'No notes yet.')]) : null,
    ...l.enquiries.flatMap((e) => (e.plan ? [section('Plan from our tools', [{ t: 'p', text: `${e.plan.title} (${e.number})` }, { t: 'bullets', items: e.plan.lines }, go('Open it in the tool', `/tools/${e.plan.tool}?${e.plan.query}`)])] : [])),
    section('Enquiries', [list(l.enquiries.map((e) => ({ id: e.id, title: e.number, detail: `${e.status}, ${when(e.created_at)}`, trailing: ['proposal', 'won'].includes(e.status) ? 'Open the proposal' : 'Write the proposal', to: `/staff/proposals/${e.id}` })), 'No enquiry form was sent for this lead.')]),
    seller ? section('Visitor history', [list(l.visits.map((v, i) => ({ id: String(i), title: v.path, detail: `${when(v.at)}, ${v.kind.replace(/_/g, ' ')}` })), 'No page history. The visitor chose essential cookies only.')]) : null
  ].filter(Boolean) as Block[], { pull: [{ id: 'leads', label: 'Leads', to: '/staff/leads' }] });
}
export function leadOrigins(o: { rows: Array<{ source: string; path: string; leads: number; won: number }> }, d: { rows: Array<{ key: string; ids: string[]; names: string[] }> }): ViewDoc {
  const opts = (g: { ids: string[]; names: string[] }) => g.ids.map((id, i): [string, string] => [id, `${g.names[i] || 'No name'} (${id.slice(0, 8)})`]);
  return doc('Lead origins', '/staff/leads/origins', [
    section('Where leads came from (90 days)', [list(o.rows.map((r, i) => ({ id: String(i), title: sourceName(r.source), detail: r.path || 'No page known', trailing: `${r.leads} ${Number(r.leads) === 1 ? 'lead' : 'leads'}, ${r.won} won` })), 'No leads yet.')]),
    section('Possible duplicates', d.rows.length ? d.rows.map((g) => card([{ t: 'h3', text: g.key },
      form(`merge-${g.key}`, [sel('from', 'Merge this one', opts(g), g.ids[1] ?? g.ids[0]), sel('into', 'Keep this one', opts(g), g.ids[0])], a('lead_merge', 'Merge', {}, 'quiet', 'Merge these two leads? The one merged is folded into the one kept.'))])) : [{ t: 'quiet', text: 'No two leads share an email address.' }])
  ]);
}

// ---- Live now, Money -------------------------------------------------------------------------------------------------
export interface Live { visitors: Array<{ sid: string; country: string | null; device: string | null; path: string | null; pages: number; level: string | null; since: string; last_at: string }>
  leads_today: number | null; unanswered: number | null; proposals_out: number | null; projects_live: number; milestones_late: number; invoices_overdue: number | null; urgent_todos: number; unread_alerts: number }
export function live(r: Live): ViewDoc {
  const t: Array<[string, unknown, string]> = [];
  if (r.leads_today !== null) t.push(['Leads in 24 hours', r.leads_today, '/staff/leads?tab=all']);
  if (r.unanswered !== null) t.push(['Unanswered leads', r.unanswered, '/staff/unanswered']);
  if (r.proposals_out !== null) t.push(['Proposals out', r.proposals_out, '/staff/enquiries']);
  t.push(['Projects live', r.projects_live, '/staff/projects'], ['Late milestones', r.milestones_late, '/staff/projects']);
  if (r.invoices_overdue !== null) t.push(['Overdue invoices', r.invoices_overdue, '/staff/money']);
  t.push(['Urgent tasks', r.urgent_todos, '/staff/tasks'], ['Unread alerts', r.unread_alerts, '/staff/alerts']);
  return doc('Live now', '/staff/live', [...tiles(t),
    ...(r.leads_today !== null ? [section(`Visitors on the site (${r.visitors.length})`, [list(r.visitors.map((v) => ({ id: v.sid, title: v.path ?? '', detail: [countryName(v.country), v.device, pagesWord(v.pages), `here since ${when(v.since)}`, `last seen ${when(v.last_at)}`].filter(Boolean).join(', '), badge: { text: v.level ?? 'cold', tone: tone(v.level ?? '') } })), 'Nobody is on the site this minute.'),
      ...(r.visitors.length ? [] : [go('See visitor history', '/staff/visitors')])])] : [])], { live: 10 });
}
export interface Money { aging: Array<{ currency: string; bucket: string; count: number; cents: number }>; received: Array<{ currency: string; month_cents: number | null; year_cents: number | null }>
  refunds_waiting: number; refunds_approved: number; transfers_to_match: number; open_invoices: number; overdue_invoices: number; last_close: string | null }
export function moneyDesk(r: Money): ViewDoc {
  return doc('Money', '/staff/money', [
    ...tiles([['Invoices open', r.open_invoices, '/staff/payments'], ['Overdue', r.overdue_invoices, '/staff/payments'], ['Refunds to decide', r.refunds_waiting, '/staff/approvals'], ['Refunds to send', r.refunds_approved, '/staff/payments'], ['Transfers to match', r.transfers_to_match, '/staff/payments']]),
    section('Received', [list(r.received.map((x) => ({ id: x.currency, title: x.currency.toUpperCase(), detail: `This month ${money(x.month_cents ?? 0, x.currency)}`, trailing: `This year ${money(x.year_cents ?? 0, x.currency)}` })), 'No payment has come in yet.')]),
    section('Owed, by age', [list(r.aging.map((x, i) => ({ id: String(i), title: `${x.currency.toUpperCase()}, ${x.bucket}`, detail: x.count === 1 ? '1 invoice' : `${x.count} invoices`, trailing: money(x.cents, x.currency) })), 'Nothing is owed.')]),
    { t: 'quiet', text: `Books closed through ${r.last_close ?? 'no month yet'}. Open Accounting to close a month and match the ledger to the payments.` }, go('Open Accounting', '/staff/accounting')
  ]);
}

// ---- Notifications -------------------------------------------------------------------------------------------------------------
export interface Prefs { topics: Array<{ topic: string; label: string; locked: boolean; email: boolean; push: boolean }>; quiet_from: number | null; quiet_to: number | null; frequency: string }
export function notifications(p: Prefs): ViewDoc {
  const hours: Array<[string, string]> = [['', 'None'], ...Array.from({ length: 24 }, (_, h): [string, string] => [String(h), `${String(h).padStart(2, '0')}:00`])];
  const locked = p.topics.filter((t) => t.locked);
  return doc('My notifications', '/staff/notifications', [section('What reaches me', [
    ...(locked.length ? [{ t: 'quiet', text: `Always sent: ${locked.map((t) => t.label).join(', ')}.` } as Block] : []),
    form('prefs', [
      ...p.topics.filter((t) => !t.locked).flatMap((t): Field[] => [{ id: `email:${t.topic}`, kind: 'switch', label: `${t.label} by email`, value: t.email }, { id: `push:${t.topic}`, kind: 'switch', label: `${t.label} in the app`, value: t.push }]),
      sel('frequency', 'How often', [['instant', 'As it happens'], ['daily', 'One email a day'], ['weekly', 'One email a week']], p.frequency),
      sel('quiet_from', 'Quiet from', hours, p.quiet_from === null ? '' : String(p.quiet_from)), sel('quiet_to', 'Quiet until', hours, p.quiet_to === null ? '' : String(p.quiet_to))
    ], a('notify_prefs_set', 'Save', {}, 'primary'))])]);
}
/** The app's switches (email:<topic>, push:<topic>) as the website form sends them: comma lists of the topics turned on. */
export function notifyParams(body: R): R {
  const on = (ch: string) => Object.entries(body).filter(([k, v]) => k.startsWith(`${ch}:`) && v === true).map(([k]) => k.slice(ch.length + 1)).filter((t) => /^[a-z_]{2,40}$/.test(t)).join(',');
  const hr = (v: unknown) => (typeof v === 'string' && /^([0-9]|1[0-9]|2[0-3])$/.test(v) ? Number(v) : null);
  return { email_topics: on('email'), push_topics: on('push'), frequency: typeof body.frequency === 'string' ? body.frequency : 'instant', quiet_from: hr(body.quiet_from), quiet_to: hr(body.quiet_to) };
}

// ---- Payments ------------------------------------------------------------------------------------------------------------------
export interface Pay { rows: Array<{ id: string; created_at: string; reference: string; kind: string; amount_cents: number; refunded_cents: number; currency: string; asset_code: string; chain: string; coin_amount: string | null; tx_hash: string; project_id: string | null; url: string | null; client_name: string | null; note: string | null; recorded_by: string | null; mark?: Mark | null }>
  open: Array<{ id: string; number: string; label: string; url: string; client_name: string; total_cents: number; paid_cents: number; currency: string; due_on: string; overdue: boolean; chase_count: number; takes?: boolean }>
  unmatched: Array<{ id: string; chain: string; asset_code: string; amount: string; tx_hash: string; to_address: string; from_address: string | null; status: string; at: string }>
  watching: Array<{ id: string; invoice: string; url: string; client_name: string; asset_code: string; amount: string; received: string; status: string; late: boolean; address: string; expires_at: string }>
  extras: Extra[]
  wallets: Array<{ chain: string; label: string | null; address: string | null; xpub: boolean }>; totals: Record<string, number> | null }
// ---- Invoices without a project -------------------------------------------------------------------------------------------------
const invoiceState = (i: { status: string; overdue: boolean }) => ({ text: i.status === 'open' && i.overdue ? 'overdue' : i.status, tone: i.status === 'paid' ? 'ok' as Tone : i.status === 'void' ? undefined : i.overdue ? 'bad' as Tone : 'warn' as Tone });
function oneInvoice(i: DirectOne, appUrl: string): Block {
  const m = (c: number) => money(c, i.currency);
  return section(`${i.number}: ${i.label}`, [{ t: 'badges', items: [invoiceState(i)] }, kv([['To', [i.client.name, i.client.company, i.client.email, countryName(i.client.country)].filter(Boolean).join(', ')], ['Issued', `${when(i.issued_at)}${i.by ? `, ${i.by}` : ''}`], ['Due', longDate(i.due_on)], ['Why it was voided', i.void_reason],
      ...i.lines.map((l): [string, string] => [l.label, m(l.cents)]), ...(i.tax_cents ? [[`HST (${i.tax_bp / 100} percent)`, m(i.tax_cents)] as [string, string]] : []), ['Total', m(i.total_cents)], ['Paid', m(i.paid_cents)], ['Still due', m(i.status === 'void' ? 0 : i.total_cents - i.paid_cents)]]),
    i.status !== 'void' ? btn(a('file', 'PDF', { kind: 'invoice', id: i.id, name: i.number })) : null, i.takes ? go('Open the payment page', `${appUrl}/pay/${i.pay_token}`) : null,
    ...(i.status !== 'open' ? [] : [form('record', [txt('amount', 'Amount received', { kind: 'number', required: true }), sel('asset_code', 'Coin', i.assets.map((x): [string, string] => [x.code, `${x.symbol} on ${chainName(x.chain)}`]), i.assets[0]?.code), txt('tx_hash', 'Transaction hash', { required: true }), txt('units', 'Coin amount', { kind: 'number' })], a('invoice_record_payment', 'Record by hand', { invoice_id: i.id })),
      form('credit', [txt('amount', 'Take off, before tax', { kind: 'number', required: true }), txt('reason', 'Why, the client reads it', { required: true }), TELL], a('invoice_credit', 'Credit it', { id: i.id })),
      i.paid_cents === 0 ? form('void', [txt('reason', 'Why it is voided', { required: true })], a('invoice_void', 'Void it', { id: i.id }, 'danger', `Void ${i.number}?`)) : null]),
    ...i.payments.map((y): Block => card([{ t: 'h3', text: y.kind === 'void' ? `${m(y.amount_cents)}, voided` : m(y.amount_cents) }, kv([['When', when(y.created_at)], ['Kind', kindWords(y)], ['Why', voidWords(y.mark)], ['Coin', `${y.coin_amount ?? y.asset_code} (${chainName(y.chain)})`], ['Refunded', y.refunded_cents ? m(y.refunded_cents) : '']]), explorer(y.chain, y.tx_hash),
      y.kind !== 'refund' && y.kind !== 'void' && y.refunded_cents < y.amount_cents ? form(`refund-${y.id}`, [txt('amount', `Refund amount (${i.currency.toUpperCase()})`, { kind: 'number', required: true }), txt('to_address', `Client's ${chainName(y.chain)} address`, { required: true }), txt('reason', 'Why', { required: true })], a('refund_ask', 'Ask for refund', { payment_id: y.id, asset_code: y.asset_code })) : null,
      canFix(y) ? go('On the wrong invoice? Correct it', `/staff/payments?on=${y.id}`) : null])),
    list(i.notices.map((n) => ({ id: n.id, title: n.code.replace(/_/g, ' '), detail: when(n.at), trailing: n.quiet ? 'not emailed' : 'emailed' })), 'Nothing sent yet.', 'Updates to the client'),
    ...i.notices.filter((n) => n.can_email).map((n): Block => btn(a('notice_email', `Email it now: ${n.code.replace(/_/g, ' ')}, ${when(n.at)}`, { id: n.id })))]);
}
export function invoices(d: InvoiceDesk, appUrl: string): ViewDoc {
  const lines: Field[] = Array.from({ length: LINES }, (_, n) => [txt(`line_${n + 1}`, `Line ${n + 1}`, { required: n === 0 }), txt(`amount_${n + 1}`, `Amount ${n + 1}, before tax`, { kind: 'number', required: n === 0 })]).flat();
  return doc('Invoices', '/staff/invoices', [...(d.one ? [oneInvoice(d.one, appUrl)] : []),
    section('Invoices without a project', [list(d.rows.map((i) => ({ id: i.id, title: `${i.number} ${i.client_name}`, detail: [money(i.total_cents, i.currency), i.company, i.label, `due ${longDate(i.due_on)}`, i.status === 'open' && i.chase_count ? `${i.chase_count} reminder(s)` : ''].filter(Boolean).join(', '), badge: invoiceState(i), to: `/staff/invoices?on=${i.id}` })), 'No invoice yet. Write the first one below.')]),
    section('Write an invoice', [{ t: 'quiet', text: DIRECT_HELP }, form('invoice', [txt('name', 'Name of the person or company'), txt('email', 'Email', { kind: 'email', required: true, hint: KNOWN }), txt('company', 'Company, if it is a person'), sel('country', 'Country', countries(), ''), txt('label', 'What it is for', { required: true }),
      sel('currency', 'Currency', [['usd', 'USD'], ['cad', 'CAD']], 'usd'), { id: 'due_on', kind: 'date', label: `Due (empty: ${d.due_days} days from today)` }, { id: 'canadian', kind: 'switch', label: `Client in Canada: add HST (${d.tax_bp_ca / 100} percent)`, value: false }, ...lines, TELL],
      a('invoice_direct', 'Issue the invoice', {}, 'primary'), [{ add: 'Add a line', open: 1, rows: Array.from({ length: LINES }, (_, n) => [`line_${n + 1}`, `amount_${n + 1}`]) }])])
  ]);
}
/** One payment (?on=<id>): what was corrected on it, or the three ways to correct it. */
function onePayment(y: Pay['rows'][number], open: Pay['open']): Block {
  const to = fixTargets(open, y), why = txt('reason', 'Why', { required: true }), pick = () => sel('invoice', 'To invoice', to, to[0]?.[0]);
  const fix = (what: string, label: string, kind?: Act['kind']) => a('payment_fix', label, { payment_id: y.id, what }, kind);
  return section(`Payment of ${money(y.amount_cents, y.currency)} on ${y.reference}`, [{ t: 'p', text: `${when(y.created_at)}, ${y.client_name ?? ''}: ${kindWords(y)}.` },
    y.kind === 'void' ? { t: 'quiet', text: voidWords(y.mark) } : null,
    y.mark?.tell ? btn(a('notice_email', 'Email the client', { id: y.mark.tell })) : y.kind === 'void' ? { t: 'quiet', text: 'The client was emailed about it.' } : null,
    ...(!canFix(y) ? [] : [{ t: 'quiet', text: FIX_HELP } as Block,
      to.length ? form('move', [pick(), why], fix('move', 'Move it')) : { t: 'quiet', text: `No other open invoice in ${y.currency.toUpperCase()} to move it to. Issue the right invoice first.` } as Block,
      to.length && y.kind === 'manual' ? form('split', [pick(), txt('amount', 'Amount to move', { kind: 'number', required: true }), why], fix('split', 'Split it')) : null,
      y.kind === 'manual' ? form('void', [why], fix('void', 'Void it', 'danger')) : { t: 'quiet', text: 'It was seen on the network, so it keeps its transaction: only its invoice can change.' } as Block])]);
}
export function payments(p: Pay, on?: string | null): ViewDoc {
  const one = on ? p.rows.find((y) => y.id === on && y.kind !== 'refund') : undefined;
  return doc('Payments', '/staff/payments', [btn(a('file', 'Download payments (CSV)', { kind: 'payments' })),
    { t: 'stats', items: [...Object.entries(p.totals ?? {}).map(([cur, cents]) => ({ label: `Received this month, ${cur.toUpperCase()}`, value: money(cents, cur) })), { label: 'Invoices open', value: String(p.open.length) }, { label: 'Overdue', value: String(p.open.filter((i) => i.overdue).length) }, { label: 'Transfers to match', value: String(p.unmatched.length) }] },
    ...(one ? [onePayment(one, p.open)] : []),
    ...(p.unmatched.length ? [section('Transfers that matched no invoice', [{ t: 'quiet', text: 'A transfer to our wallet with an amount no quote asked for. Find the client (the amount, the time, the sender), then link it to their invoice with what it is worth, or ignore it if it is not ours.' },
      ...p.unmatched.map((t): Block => card([{ t: 'h3', text: `${t.amount} (${chainName(t.chain)})` }, kv([['When', when(t.at)], ['From', t.from_address ?? ''], ['Status', t.status]]), explorer(t.chain, t.tx_hash),
        t.status === 'confirmed' ? form(`link-${t.id}`, [sel('invoice_id', 'Invoice', p.open.map((i): [string, string] => [i.id, `${i.number} ${i.client_name}`]), p.open[0]?.id), txt('amount', 'Worth, in the invoice currency', { kind: 'number', required: true })], a('crypto_transfer_link', 'Link', { transfer_id: t.id }))
          : { t: 'quiet', text: 'Wait until the transfer is confirmed.' },
        form(`ignore-${t.id}`, [txt('note', 'Why it is not ours')], a('crypto_transfer_ignore', 'Ignore', { transfer_id: t.id }))]))])] : []),
    ...(p.extras.length ? [section('Extra money to settle', [{ t: 'quiet', text: EXTRA_HELP },
      ...p.extras.map((x): Block => card([{ t: 'h3', text: `${x.amount} extra on ${x.invoice}` }, kv([['Client', x.client_name], ['Worth', money(x.cents, x.currency)], ['Network', chainName(x.chain)]]),
        x.invoices.length ? form(`credit-${x.id}`, [sel('invoice_id', 'Invoice', x.invoices.map((i): [string, string] => [i.id, i.number]), x.invoices[0]!.id)], a('crypto_extra_settle', 'Credit it', { quote_id: x.id, how: 'credited' })) : null,
        !x.can_return ? { t: 'quiet', text: EXTRA_ADMIN } : form(`return-${x.id}`, [txt('to_address', "The client's address", { required: true }), txt('tx_hash', 'Hash of your transfer', { required: true })], a('crypto_extra_settle', 'Mark sent back', { quote_id: x.id, how: 'returned' }))]))])] : []),
    section('Being paid now', [list(p.watching.map((w) => ({ id: w.id, title: `${w.invoice} ${w.client_name}`, detail: `Asked ${w.amount}, received ${w.received}, held until ${when(w.expires_at)}`, badge: { text: `${w.status}${w.late ? ', late' : ''}`, tone: ['underpaid', 'overpaid'].includes(w.status) ? 'bad' as Tone : w.status === 'seen' ? 'warn' as Tone : undefined }, to: w.url })), 'No payment on its way.')]),
    section('Open invoices', [list(p.open.map((i) => ({ id: i.id, title: `${i.number} ${i.client_name}`, detail: `${i.label}. Due ${i.due_on}. Reminders ${i.chase_count}`, trailing: money(i.total_cents - i.paid_cents, i.currency), ...(i.overdue ? { badge: { text: 'overdue', tone: 'bad' as Tone } } : {}), to: i.url })), 'Every invoice is paid.')]),
    section('Payments and refunds', [list(p.rows.map((y) => ({ id: y.id, title: `${y.reference}${y.client_name ? ` ${y.client_name}` : ''}`,
      detail: [when(y.created_at), kindWords(y), voidWords(y.mark), `${y.coin_amount ?? y.asset_code} (${chainName(y.chain)})`, y.refunded_cents ? `refunded ${money(y.refunded_cents, y.currency)}` : ''].filter(Boolean).join(', '),
      trailing: y.kind === 'void' ? 'voided' : money(y.kind === 'refund' ? -y.amount_cents : y.amount_cents, y.currency), ...(y.kind === 'void' || canFix(y) ? { to: `/staff/payments?on=${y.id}` } : y.url ? { to: y.url } : {}) })), 'No payments yet.')]),
    section('Receiving wallets', [list(p.wallets.map((w, i) => ({ id: String(i), title: chainName(w.chain), detail: [w.label, w.xpub ? 'A new address for every invoice' : w.address].filter(Boolean).join(', ') })), 'No wallet yet: an Admin adds them under Wallets.')])
  ]);
}

// ---- Expenses (0163) -----------------------------------------------------------------------------------------------------------
const receiptField = (required: boolean): Field => ({ id: 'file', kind: 'file', label: `Receipt: PDF, JPG or PNG, up to 10 MB${required ? '' : ' (you can add it later)'}`, accept: RECEIPT_TYPES, maxBytes: RECEIPT_MAX, required });
const costFields = (d: ExpenseDesk): Field[] => [txt('supplier', 'Who was paid', { required: true }), txt('what', 'What for', { required: true }), sel('account', 'Kind of cost', d.kinds.map((k): [string, string] => [k.code, k.name]), d.kinds[0]?.code), sel('project', 'Project', onProject(d), ''),
  txt('amount', 'Amount', { kind: 'number', required: true }), txt('tax', 'HST in it', { kind: 'number' }), sel('currency', 'Currency', [['cad', 'CAD'], ['usd', 'USD']], 'cad')];
const onProject = (d: ExpenseDesk): Array<[string, string]> => [['', 'No project'], ...d.projects.map((x): [string, string] => [x.number, `${x.number} ${x.name.length > 24 ? `${x.name.slice(0, 22).trim()}...` : x.name}`])];   // one line of a phone
const dayField = (id: string, label: string): Field => ({ id, kind: 'date', label, value: torontoToday() });
function oneExpense(e: Expense, d: ExpenseDesk): Block {
  const st = stateOf(e), cents = (c: number) => (c / 100).toFixed(2), back = e.status === 'waiting';
  return section(`${e.supplier}, ${money(e.amount_cents, e.currency)}`, [{ t: 'badges', items: [{ text: st.text, tone: tone(st.tone) }] }, kv(factsOf(e)),
    e.receipt ? btn(a('file', 'Open the receipt', { kind: 'receipt', id: e.id, type: e.receipt, name: `receipt-${e.supplier}` })) : e.can_void ? form('receipt', [receiptField(true)], a('expense_receipt_add', 'Add the receipt', { id: e.id })) : null,
    ...(e.can_decide ? [form('yes', [sel('account', 'Kind of cost', d.kinds.map((k): [string, string] => [k.code, k.name]), e.account), sel('project', 'Project', onProject(d), e.project ?? ''), ...(e.repeated ? [txt('amount', 'Amount of the bill', { kind: 'number', value: cents(e.amount_cents) })] : []), txt('tax', 'HST in it', { kind: 'number', value: cents(e.tax_cents) })], a('expense_decide', 'Approve', { id: e.id, approve: 'true' }, 'primary')),
      form('no', [txt('reason', `Why not${e.payer ? ', the person reads it' : ''}`, { required: true })], a('expense_decide', 'Decline', { id: e.id, approve: 'false' }))] : d.all && back ? [{ t: 'quiet', text: 'You paid this yourself, so somebody else in Finance or an Admin checks it.' } as Block] : []),
    e.can_pay_back ? form('back', [dayField('paid_on', 'Paid back on'), sel('from', 'From', FROM, 'bank'), txt('note', 'Note')], a('expense_paid_back', 'Mark paid back', { id: e.id }, 'primary')) : null,
    e.can_void && !(e.can_decide && e.payer) ? form('void', [txt('reason', back ? 'Why you take it back' : 'Why it is voided', { required: true })], a('expense_void', back ? 'Take it back' : 'Void it', { id: e.id }, 'danger')) : null]);
}
export function expenses(d: ExpenseDesk, on?: string | null): ViewDoc {
  const one = on ? d.rows.find((e) => e.id === on) : undefined;
  return doc('Expenses', '/staff/expenses', [{ t: 'quiet', text: INTRO(d.all) },
    { t: 'stats', items: [{ label: 'Waiting for a yes', value: String(d.waiting) }, ...Object.entries(d.month).map(([cur, c]) => ({ label: `Spent this month, ${cur.toUpperCase()}`, value: money(c, cur) })), ...d.owed.map((o) => ({ label: d.all ? `Owed to ${o.name}` : 'Owed to you', value: money(o.cents, o.currency) }))] },
    ...(one ? [oneExpense(one, d)] : []),
    section(d.all ? 'Every expense' : 'Your expenses', [list(d.rows.map((e) => { const st = stateOf(e); return { id: e.id, title: `${e.supplier}: ${e.what}`, detail: [money(e.amount_cents, e.currency), longDate(e.spent_on), e.kind, d.all ? (e.mine ? 'paid by you' : e.payer ? `paid by ${e.payer}` : '') : '', e.project, e.receipt ? '' : 'no receipt'].filter(Boolean).join(', '), badge: { text: st.text, tone: tone(st.tone) }, to: `/staff/expenses?on=${e.id}` }; }), 'No expense here. Add one below.')]),
    section('Add an expense', [form('expense', [...costFields(d), dayField('spent_on', 'Paid on'), ...(d.all ? [sel('payer', 'Paid by', payers(d), 'bank')] : []), receiptField(!d.all)], a('expense_add', 'Add the expense', {}, 'primary'))]),
    ...(d.all ? [section('Costs that repeat each month', [{ t: 'quiet', text: 'Each one is proposed on its day and waits for your yes, with one To do a month.' },
      ...(d.repeats.length ? d.repeats.map((r): Block => card([{ t: 'h3', text: `${r.supplier}, ${money(r.amount_cents, r.currency)}` }, { t: 'quiet', text: [r.what, r.kind, `day ${r.day}`, repeatFrom(r.paid_from), r.project].filter(Boolean).join(', ') }, btn(a('expense_recurring_stop', 'Stop it', { id: r.id }, 'quiet', 'Stop this repeated cost? What is already added stays.'))])) : [{ t: 'quiet', text: 'Nothing repeats yet.' } as Block]),
      form('repeat', [...costFields(d), txt('day', 'Day of the month, 1 to 28', { kind: 'number', required: true }), sel('from', 'Paid from', FROM, 'bank')], a('expense_recurring_add', 'Save the repeated cost'))])] : [])
  ], { pull: FILTERS.map(([v, l]) => ({ id: v || 'all', label: l, to: v ? `/staff/expenses?status=${v}` : '/staff/expenses' })) });
}

// ---- Projects ------------------------------------------------------------------------------------------------------------------
export const PROJECT_TABS: Array<[string, string]> = [['now', 'Now'], ['late', 'Late'], ['accepted', 'Booked'], ['signed', 'Signed'], ['deposit_paid', 'Deposit paid'], ['live', 'Live'], ['delivered', 'Delivered'], ['closed', 'Closed'], ['cancelled', 'Cancelled']];
export interface ProjectRow { id: string; number: string; status: string; project_name: string; currency: string; created_at: string; client_name: string; sales_name: string | null; delivery_name: string | null
  total_cents: number; paid_cents: number; open_cents: number; overdue: boolean; next_milestone: { title: string; due_on: string | null } | null; waiting_client: number; asks: number }
export function projects(r: { rows: ProjectRow[]; counts: Record<string, number> | null }, q: { status: string; q: string; mine: boolean }): ViewDoc {
  const c = r.counts ?? {};
  const href = (o: Partial<typeof q>) => { const x = { ...q, ...o }; return `/staff/projects?${new URLSearchParams({ status: x.status, ...(x.q ? { q: x.q } : {}), ...(x.mine ? { mine: '1' } : {}) })}`; };
  return doc('Projects', '/staff/projects', [
    ...tiles([['Booked, waiting for signature or deposit', (c.accepted ?? 0) + (c.signed ?? 0), '/staff/projects?status=accepted'], ['Live', (c.deposit_paid ?? 0) + (c.live ?? 0), '/staff/projects?status=live'], ['Delivered, balance to collect', c.delivered ?? 0, '/staff/projects?status=delivered'], ['Closed', c.closed ?? 0, '/staff/projects?status=closed']]),
    { t: 'chips', items: PROJECT_TABS.map(([k, label]) => ({ label, to: href({ status: k }), on: k === q.status })) },
    ...(q.q ? [{ t: 'quiet', text: `Showing projects that match "${q.q}".` } as Block] : []),
    list(r.rows.map((p) => ({ id: p.id, title: `${p.number} ${p.project_name}`,
      detail: [p.client_name, p.status.replace('_', ' '), p.overdue ? 'overdue' : '', p.asks > 0 ? 'change asked' : '', p.waiting_client > 0 ? 'client to answer' : '', p.next_milestone ? `${p.next_milestone.title}${p.next_milestone.due_on ? `, ${dayMonth(p.next_milestone.due_on)}` : ''}` : '', p.delivery_name ?? p.sales_name ?? '', p.open_cents > 0 ? `due ${money(p.open_cents, p.currency)}` : '', when(p.created_at)].filter(Boolean).join(', '),
      trailing: money(p.total_cents, p.currency), ...(p.overdue || p.asks > 0 ? { badge: { text: p.overdue ? 'overdue' : 'change asked', tone: 'bad' as Tone } } : {}), to: `/staff/projects/${p.id}` })), q.status === 'late' ? 'No milestone is past its date.' : 'No projects here. A project appears the moment a client accepts a proposal.')
  ], { search: true, pull: [{ id: 'mine', label: 'Mine', to: href({ mine: true }) }, { id: 'all', label: 'All', to: href({ mine: false }) }] });
}
export interface Project {
  id: string; number: string; status: string; project_name: string; currency: string; created_at: string; client_name: string; sales_name: string | null; delivery_name: string | null; delivery_id: string | null; client_id: string; twin?: { id: string | null; email: string } | null; may_email?: boolean; files?: ProjectFile[] | null; files_note?: FilesNote; fixes?: FixLine[]; data_checks?: CheckIssue[]
  total_cents: number; paid_cents: number; open_cents: number; overdue: boolean; signed_at: string | null; signed_outside?: { on: string; why: string; by: string | null } | null; proposal_id?: string; may_collect?: boolean; stops?: Record<string, { kind: string; why: string; at: string; by: string | null }>; starts_on: string | null; delivered_at: string | null; cancel_reason: string | null; lead_id: string | null; enquiry_id: string
  client: { name: string; company: string | null; country: string | null; email: string | null; phone: string | null; /** false when email to them came back */ email_ok?: boolean; activated: boolean; last_sign_in_at: string | null; second_name: string | null; second_email: string | null }
  milestones: Array<{ id: string; title: string; due_on: string | null; status: string; needs_approval: boolean; note: string | null; client_note: string | null }>
  invoices: Array<{ id: string; number: string; kind: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; chase_count: number }>
  payments: Array<{ id: string; reference: string; kind: string; amount_cents: number; refunded_cents: number; currency: string; asset_code: string; chain: string; coin_amount: string | null; tx_hash: string; created_at: string; note: string | null; recorded_by: string | null; mark?: Mark | null }>
  quotes: Array<{ id: string; invoice: string; symbol: string; chain: string; amount: string; received: string; status: string; late: boolean; created_at: string; expires_at: string }>
  assets: Array<{ code: string; symbol: string; chain: string }>
  refunds: Array<{ id: string; amount_cents: number; reason: string; status: string; asked_by: string; decided_by: string | null; created_at: string; asset_code: string; to_address: string; tx_hash: string | null }>
  changes: Array<{ id: string; body: string; status: string; amount_cents: number | null; weeks: number | null; asked_by: string; created_at: string }>
  messages: Array<{ id: string; author: string; staff_name: string | null; body: string; at: string }>
  documents: Array<{ id: string; kind: string; created_at: string; sha256: string }>
  history: Array<{ from: string | null; to: string; at: string; reason: string | null; by: string }>
  notices: Array<{ id?: string; code: string; at: string; audience: string; quiet?: boolean; can_email?: boolean }>; later_cents?: number; back_cents?: number; credit_refs?: Record<string, number>; can_start?: boolean
  staff: Array<{ id: string; name: string; role: string }>; refund_limit_cents: number; cancel_refund_pct: number
}
/** On unless switched off: then the client gets no email about the change. */
const TELL: Field = { id: 'tell', kind: 'switch', label: 'Tell the client by email', value: true };
/** One open milestone on its own screen: a new date or title, or out of the plan. */
function milestone(p: Project, ms: Project['milestones'][number]): ViewDoc {
  return doc(ms.title, `/staff/projects/${p.id}?milestone=${ms.id}`, [
    { t: 'quiet', text: `${p.number} ${p.project_name}. ${p.client.name} gets a message when the date moves or the milestone is taken out.` },
    section('Change it', [form(`change-${ms.id}`, [txt('title', 'Milestone', { value: ms.title, required: true }), { id: 'due_on', kind: 'date', label: 'Date', value: ms.due_on ?? '', required: !!ms.due_on }, { id: 'needs_approval', kind: 'switch', label: 'Client approves it', value: ms.needs_approval }, txt('why', 'Why the date moves (the client reads it)', { kind: 'long' })],
      a('milestone_change', 'Save', { id: ms.id, do: 'save' }, 'primary'))]),
    section('Take it out of the plan', [form(`remove-${ms.id}`, [txt('why', 'Why (the client reads it)', { required: true, kind: 'long' })], a('milestone_change', 'Remove it', { id: ms.id, do: 'remove' }, 'danger', 'Take this milestone out of the plan?'))]),
    { t: 'button', label: 'Back to the project', to: `/staff/projects/${p.id}` }]);
}
/** An open invoice for who collects it: the link to pay it, one reminder a day, and a stop when the client will not pay or disputes it. */
function collect(i: Project['invoices'][number], stop: NonNullable<Project['stops']>[string] | undefined, end: boolean): Block[] {
  if (stop) return [{ t: 'note', tone: 'warn', text: `${stop.kind === 'refused' ? 'The client says they will not pay.' : 'The client disputes this invoice.'} No reminder goes out. ${stop.by ?? ''}, ${when(stop.at)}: ${stop.why}` },
    ...(end ? [form(`stop-${i.id}`, [txt('why', 'What changed', { required: true })], a('invoice_stop', 'Allow reminders again', { invoice_id: i.id, kind: 'end' }))] : [])];
  return [btn(a('invoice_link', 'Get the pay link', { invoice_id: i.id })), btn(a('invoice_remind', 'Send a payment reminder', { invoice_id: i.id }, 'quiet', 'Email the client one reminder for this invoice?')),
    form(`stop-${i.id}`, [{ ...sel('kind', 'They will not pay, or dispute it', [['refused', 'They refuse to pay'], ['disputed', 'They dispute the invoice']], ''), required: true } as Field, txt('why', 'What they said', { required: true })], a('invoice_stop', 'Stop the reminders and tell Finance', { invoice_id: i.id }))];
}
/** For an Admin: signed on paper or in another service (the website's form, src/features/proposal/SignedElsewhere.tsx). */
const signedForm = (proposal: string): Block => form('signed', [{ id: 'signed_on', kind: 'date', label: 'The client signed it another way: the day', required: true }, txt('why', 'Why it was signed another way', { required: true }), { id: 'file', kind: 'file', label: 'Signed copy, a PDF up to 20 MB', accept: 'application/pdf', maxBytes: 20 * 1024 * 1024, required: true }],
  a('sow_signed_outside', 'Mark it as signed', { proposal_id: proposal }, 'quiet', 'It then counts as signed everywhere, and the client gets an email. Go on?'));
export function project(p: Project, role: string, one?: string | null, inbox = false): ViewDoc {
  const change = ['admin', 'delivery'].includes(role) && one ? p.milestones.find((x) => x.id === one && x.status === 'open') : undefined;
  if (change && !['closed', 'cancelled'].includes(p.status)) return milestone(p, change);
  const id = p.id;
  const money_ = ['admin', 'finance'].includes(role), delivery = ['admin', 'delivery'].includes(role), closed = ['closed', 'cancelled'].includes(p.status);
  const openMs = p.milestones.some((x) => x.status !== 'done'), openInv = p.invoices.some((x) => x.status === 'open');
  const m = (c: number | null) => money(c ?? 0, p.currency);
  const cur = p.currency.toUpperCase();
  return doc(`${p.number} ${p.project_name}`, `/staff/projects/${id}`, [
    { t: 'badges', items: [{ text: p.status.replace('_', ' '), tone: p.status === 'live' ? 'ok' : 'warn' }, ...(p.overdue ? [{ text: 'overdue', tone: 'bad' as Tone }] : [])] },
    ...(projectChecks(p.data_checks, id, p.client_id) ? [projectChecks(p.data_checks, id, p.client_id) as Block] : []),
    section('Client', [kv([['Name', p.client.name], ['Company', p.client.company], ['Email', p.client.email], ['Phone', p.client.phone], ['Country', countryName(p.client.country)], ['Second contact', [p.client.second_name, p.client.second_email].filter(Boolean).join(', ')],
      ['Account', p.client.activated ? `Open, last sign-in ${when(p.client.last_sign_in_at)}` : 'Not opened yet']]), leadLink(p.lead_id),
      p.twin ? { t: 'note', tone: 'warn', text: `${SUGGEST} It is ${p.twin.email}.${p.twin.id ? '' : ' If it is the same person, ask an Admin to join them.'}` } : null, p.twin?.id ? go('See if they can be joined', joinUrl(p.client_id, p.twin.id)) : null]),
    section('Where it stands', [kv([['Total', m(p.total_cents)], ['Paid', m(p.paid_cents)], ['Due now', m(p.open_cents)], ['Invoiced on delivery', p.later_cents ? m(p.later_cents) : ''], ['To send back', p.back_cents ? m(p.back_cents) : ''], ['Signed', p.signed_outside ? signedLine(p.signed_outside) : when(p.signed_at)], ['Started', p.starts_on ?? ''], ['Sales', p.sales_name], ['Delivery lead', p.delivery_name ?? 'Not assigned']]),
      role === 'admin' && !closed && !p.signed_at && p.proposal_id ? signedForm(p.proposal_id) : null,
      role === 'admin' && !closed ? form('assign', [sel('staff_id', 'Delivery lead', p.staff.map((s): [string, string] => [s.id, `${s.name} (${s.role})`]), p.delivery_id ?? '')], a('project_assign', 'Assign', { id })) : null,
      !closed && delivery && p.can_start ? btn(a('project_status', 'Start the work', { id, status: 'live' }, 'primary')) : null,
      !closed && delivery && p.status === 'live' && openMs ? { t: 'quiet', text: 'Finish or remove the open milestones, then mark the project delivered here.' } : null,
      !closed && delivery && p.status === 'live' && !openMs ? btn(a('project_status', 'Mark delivered (issues the balance invoice)', { id, status: 'delivered' }, 'primary', 'Mark this project delivered? The balance invoice goes to the client.')) : null,
      !closed && money_ && p.status === 'delivered' && openInv ? { t: 'quiet', text: 'An invoice is still open. Once it is paid or voided you can close the project here.' } : null,
      !closed && money_ && p.status === 'delivered' && !openInv ? btn(a('project_status', 'Close the project', { id, status: 'closed' }, 'primary', 'Close this project?')) : null,
      !closed && (p.status === 'delivered' || p.status === 'closed') && role !== 'finance' ? btn(a('review_ask', 'Ask for a review', { project_id: id })) : null,
      role === 'admin' && !closed && p.status !== 'delivered' ? form('cancel', [txt('reason', 'Why it is cancelled (the client sees it)')], a('project_status', 'Cancel the project', { id, status: 'cancelled' }, 'danger', 'Cancel this project? Open invoices are voided.')) : null,
      role === 'admin' && !closed && p.status !== 'delivered' ? { t: 'quiet', text: `Open invoices are voided. Before work starts the statement of work refunds ${p.cancel_refund_pct} percent of the deposit: ask for it on the payment below.` } : null,
      (p.status === 'closed' ? money_ : delivery && (['live', 'delivered'].includes(p.status) || (role === 'admin' && p.status === 'signed'))) ? go('Undo this step or change its day', `/staff/projects/${id}/fix`) : null,
      p.cancel_reason ? { t: 'quiet', text: `Cancelled: ${p.cancel_reason}` } : null]),
    section('Milestones', [
      ...(p.milestones.length ? p.milestones.map((ms): Block => card([{ t: 'h3', text: ms.title }, { t: 'badges', items: [{ text: ms.status === 'review' ? 'with the client' : ms.status, tone: ms.status === 'done' ? 'ok' : ms.status === 'review' ? 'warn' : undefined }] },
        kv([['Date', ms.due_on ?? '']]), ms.note ? { t: 'quiet', text: `We sent: ${ms.note}` } : null, ms.client_note ? { t: 'p', text: `Client: ${ms.client_note}` } : null,
        delivery && ms.status === 'open' && ['deposit_paid', 'live'].includes(p.status) ? form(`deliver-${ms.id}`, [txt('note', 'Note to the client, with the link to the work', { kind: 'long' })], a('milestone_deliver', 'Deliver', { id: ms.id }, 'primary')) : null,
        delivery && !closed && ms.status === 'review' ? btn(a('milestone_change', 'Take it back', { id: ms.id, do: 'take_back' }, 'quiet', 'Take it back from the client? You can change it and deliver it again.')) : null,
        delivery && ms.status !== 'open' && ['deposit_paid', 'live'].includes(p.status) ? go(ms.status === 'done' ? 'Undo or change the day' : 'Put it right', `/staff/projects/${id}/fix?step=${ms.id}`) : null,
        delivery && !closed && ms.status === 'open' ? { t: 'button', label: 'Change or remove', to: `/staff/projects/${id}?milestone=${ms.id}` } : null])) : [{ t: 'quiet', text: 'No milestones yet.' } as Block]),
      delivery && !closed ? form('milestone', [txt('title', 'New milestone', { required: true }), { id: 'due_on', kind: 'date', label: 'Date' }, { id: 'needs_approval', kind: 'switch', label: 'Client approves it', value: false }], a('milestone_save', 'Add', { project_id: id })) : null]),
    section('Invoices and payments', [
      p.back_cents ? { t: 'note', tone: 'warn', text: `The price went down after the client paid: ${m(p.back_cents)} goes back to them. Finance asks the client for an address, then asks for the refund beside the payment and picks The lower price. It is approved like every refund.` } : null,
      p.invoices.length ? null : { t: 'quiet', text: 'No invoices yet.' },
      ...p.invoices.map((i): Block => card([{ t: 'h3', text: `${i.number} ${i.label}` }, { t: 'badges', items: [{ text: `${i.status}${i.chase_count ? `, ${i.chase_count} reminder(s)` : ''}`, tone: i.status === 'paid' ? 'ok' : 'warn' }] },
        kv([['Total', m(i.total_cents)], ['Paid', m(i.paid_cents)], ['Due', i.due_on]]),
        btn(a('file', 'Invoice PDF', { kind: 'invoice', id: i.id, name: i.number })),
        ...(p.may_collect && i.status === 'open' && (i.kind !== 'deposit' || p.signed_at) ? collect(i, p.stops?.[i.id], money_) : []),
        money_ && i.status === 'open' ? form(`record-${i.id}`, [txt('amount', `Credit (${cur})`, { kind: 'number', required: true }), sel('asset_code', 'Coin it was paid in', p.assets.map((x): [string, string] => [x.code, `${x.symbol} on ${chainName(x.chain)}`]), p.assets[0]?.code),
          txt('tx_hash', 'Transaction hash'), txt('units', 'Coin amount', { kind: 'number' })], a('invoice_record_payment', 'Record by hand', { invoice_id: i.id })) : null,
        money_ && i.status === 'open' && i.paid_cents === 0 ? form(`void-${i.id}`, [txt('reason', 'Why void it')], a('invoice_void', 'Void', { id: i.id }, 'danger', `Void ${i.number}?`)) : null])),
      money_ && !closed ? form('invoice', [txt('label', 'Another invoice: what for', { required: true }), txt('amount', 'Amount before tax', { kind: 'number', required: true }), TELL], a('invoice_other', 'Issue invoice', { project_id: id })) : null,
      ...p.payments.map((y): Block => card([{ t: 'h3', text: `${y.reference}: ${m(y.amount_cents)}` },
        kv([['When', when(y.created_at)], ['Kind', kindWords(y)], ['Coin', `${y.coin_amount ?? y.asset_code} (${chainName(y.chain)})`], ['Refunded', y.refunded_cents ? m(y.refunded_cents) : '']]),
        explorer(y.chain, y.tx_hash),
        money_ && y.kind !== 'refund' && y.kind !== 'void' && y.refunded_cents < y.amount_cents ? form(`refund-${y.id}`, [txt('amount', `Amount (${cur})`, { kind: 'number', required: true }), txt('to_address', `Client's ${chainName(y.chain)} address`, { required: true }),
          ...(p.credit_refs?.[y.reference] ? [sel('credit', 'What the refund is for', [['', 'Pick one'], ['true', `The lower price, up to ${m(p.credit_refs[y.reference]!)}`], ['false', 'Something else']], '')] : []), txt('reason', 'Why', { required: true })],
          a('refund_ask', 'Ask for refund', { payment_id: y.id, asset_code: y.asset_code })) : null,
        money_ && (y.kind === 'void' || canFix(y)) ? go(y.kind === 'void' ? 'Why it was voided' : 'On the wrong invoice? Correct it', `/staff/payments?on=${y.id}`) : null])),
      ...(p.quotes.length ? [list(p.quotes.map((x) => ({ id: x.id, title: `${x.invoice}: ${x.amount} ${x.symbol} on ${chainName(x.chain)}`, detail: `Received ${x.received} ${x.symbol}. Quoted ${when(x.created_at)}, held until ${when(x.expires_at)}`, badge: { text: `${x.status}${x.late ? ', late' : ''}`, tone: x.status === 'paid' ? 'ok' as Tone : ['underpaid', 'overpaid', 'seen'].includes(x.status) ? 'bad' as Tone : undefined } })), '')] : []),
      money_ ? { t: 'quiet', text: `Refunds up to ${m(p.refund_limit_cents)} are approved at once; above it an Admin who did not ask approves them. Then send the coin from our wallet and record the hash in Approvals. Nothing here sends funds.` } : null,
      ...(p.refunds.length ? [list(p.refunds.map((x) => ({ id: x.id, title: `${m(x.amount_cents)} to ${x.to_address}`, detail: [x.reason, x.asked_by, when(x.created_at), x.decided_by].filter(Boolean).join(', '), trailing: x.status === 'done' ? 'sent' : x.status === 'approved' ? 'approved, to send' : x.status })), '')] : [])]),
    section('Changes to the scope', [
      ...(p.changes.length ? p.changes.map((s): Block => card([{ t: 'p', text: s.body }, { t: 'quiet', text: `${s.asked_by === 'client' ? 'Asked by the client' : 'Proposed by us'}, ${when(s.created_at)}: ${s.status}${s.amount_cents !== null ? `, ${changePrice(s.amount_cents, p.currency)}` : ''}` },
        ['asked', 'quoted', 'expired'].includes(s.status) && !closed && role !== 'finance' ? form(`quote-${s.id}`, [txt('amount', 'Price before tax (a minus lowers the price)', { value: s.amount_cents !== null ? String(s.amount_cents / 100) : '' }), txt('weeks', 'Extra weeks', { kind: 'number', value: s.weeks ? String(s.weeks) : '' }), txt('answer', 'Note to the client'), TELL],
          a('change_quote', s.status === 'asked' ? 'Send the price' : 'Price again', { id: s.id })) : null])) : [{ t: 'quiet', text: 'No changes asked.' } as Block]),
      !closed && role !== 'finance' ? form('change', [txt('body', 'Propose a change', { required: true }), txt('amount', 'Price before tax (a minus lowers the price)'), TELL], a('change_quote', 'Send to the client', { project_id: id })) : null]),
    ...(p.may_email && p.client.email ? [section(`Email ${p.client.email}`, [{ t: 'quiet', text: 'For a longer text or one that is not about this project. It is in the client\'s conversation in the inbox, and you get a To do when they answer.' }, form('email', [txt('subject', 'Subject', { required: true }), txt('body', 'Message', { kind: 'long', required: true })], a('client_email', 'Send email', { id: p.client_id }, 'primary'))])] : []),
    ...(inbox ? [go('Open in the inbox', `/staff/inbox?c=text:${id}`), go(`Everything with ${p.client.name}`, `/staff/inbox?person=${p.client_id}`)] : []),
    section('Messages with the client', [p.client.email_ok === false ? { t: 'note', tone: 'bad', text: 'Email to this client does not arrive. They see your message only when they open their account. Ask them for another address.' } : null, form('message', [txt('body', p.client.email_ok === false ? 'Write to the client (in their account only)' : 'Write to the client (emailed to them, signed with your first name)', { kind: 'long', required: true })], a('project_message', 'Send', { project_id: id }, 'primary')),
      ...p.messages.map((x): Block => card([{ t: 'quiet', text: `${x.author === 'client' ? p.client.name : x.staff_name ?? 'TokenRocket'}, ${when(x.at)}` }, { t: 'p', text: x.body }]))]),
    ...(p.files ? [section('Files from the client', [...(p.files.length ? p.files.map((f): Block => card([{ t: 'h3', text: f.name }, { t: 'quiet', text: `${fileFacts(f)}, ${when(f.created_at)}` }, btn(a('file', 'Open', { kind: 'client_file', id: f.id, name: f.name }))])) : [{ t: 'quiet', text: 'No files. The client adds them on their project page.' } as Block]),
      p.files.length ? { t: 'quiet', text: 'Only the client, the seller, the delivery lead and the Admins open these.' } : null, p.files_note && filesNote(p.files_note, when) ? { t: 'quiet', text: filesNote(p.files_note, when) } : null])] : []),
    section('Documents', p.documents.length ? p.documents.map((d): Block => {
      const title = SOW_DOCS[d.kind] ?? d.kind;
      return card([{ t: 'h3', text: title }, { t: 'quiet', text: `${when(d.created_at)}, sha256 ${d.sha256.slice(0, 12)}` }, btn(a('file', 'Open', { kind: 'document', id: d.id, name: title }))]);
    }) : [{ t: 'quiet', text: 'The certified copy appears once the client signs.' }]),
    section('History', [list(p.history.map((h, i) => ({ id: String(i), title: `${h.from ? `${h.from.replace('_', ' ')} to ` : ''}${h.to.replace('_', ' ')}`, detail: [when(h.at), h.by, h.reason].filter(Boolean).join(', ') })), 'No moves yet.'),
      p.fixes?.length ? list(p.fixes.map((f, i) => ({ id: `fix-${i}`, title: fixLine(f), detail: `${when(f.at)}, ${f.by ?? ''}. ${fixWhy(f)}` })), '', 'Put right by hand') : null]),
    section('What the client was sent', [list(p.notices.map((n, i) => ({ id: String(i), title: `${n.code.replace(/_/g, ' ')}${n.quiet ? ' (not emailed)' : ''}`, detail: `${when(n.at)}, to ${n.audience}` })), 'Nothing sent yet.'),
      ...p.notices.filter((n) => n.can_email && n.id).map((n): Block => btn(a('notice_email', `Email it now: ${n.code.replace(/_/g, ' ')}, ${when(n.at)}`, { id: n.id! })))])
  ], { pull: [{ id: 'projects', label: 'Projects', to: '/staff/projects' }, ...(p.lead_id ? [{ id: 'lead', label: 'Lead', to: `/staff/leads/${p.lead_id}` }] : [])] });
}

/** One step of a project put right (0165): a form for each change this person may make, after what the client was already sent. */
export const stepFix = (s: StepFix): ViewDoc => doc('Put a step right', `/staff/projects/${s.id}/fix?step=${s.milestone?.id ?? 'project'}`, [
  go(s.number, `/staff/projects/${s.id}`), { t: 'p', text: `${stepTitle(s)}${s.milestone ? `, on ${s.project_name}` : ''}` },
  section('What the client was sent', [{ t: 'quiet', text: sentIntro(s) }, s.sent.length ? list(s.sent.map((n, i) => ({ id: String(i), title: n.code.replace(/_/g, ' '), detail: `${when(n.at)}, ${n.emailed ? 'email and account' : 'account only'}` })), '') : null]),
  ...(s.options.length ? s.options.map((o) => section(o.label, [o.day ? { t: 'quiet', text: `Now ${longDate(o.day)}.` } : null, o.note ? { t: 'quiet', text: o.note } : null,
    form(`fix-${o.key}`, [...(o.max ? [{ id: 'day', kind: 'date', label: 'The real day', value: o.day, required: true } as Field] : []), txt('reason', 'Why (only staff read it, in the log)', { kind: 'long', required: true }), { id: 'tell', kind: 'switch', label: `Tell the client. ${TELL_ABOUT(o)}`, value: false },
      ...(o.tells ? [] : [txt('say', 'What the client reads, when you tell them', { kind: 'long' })])], a('step_fix', 'Save the change', { do: o.key, step: s.milestone?.id ?? 'project', sent: s.sent.length }, 'primary', 'Save this change? Your reason goes in the log.'))])) : [{ t: 'quiet', text: NOT_HERE } as Block])
]);

// ---- Documents to sign: a PDF is prepared on the website; the app follows it, reminds, withdraws and opens the signed copy -----
const TZ = 'America/Toronto', DOC_TONE: Record<string, Tone> = { signed: 'ok', expired: 'bad', sent: 'warn', opened: 'warn', part: 'warn' };
export const toSign = (rows: DocRow[]): ViewDoc => doc('Documents to sign', '/staff/to-sign', [
  { t: 'quiet', text: 'Upload a PDF and mark its places on the website. Here you follow it until everyone has signed.' },
  list(rows.map((d) => ({ id: d.id, title: d.title, detail: `${d.number}, ${d.signers.map((x) => x.name).join(', ')}. ${stateLine(d, TZ)}`, trailing: STATE_WORD[d.state], to: `/staff/to-sign/${d.id}` })), 'No documents yet.')]);
export function docToSign(d: DocView): ViewDoc {
  const live = ['sent', 'opened', 'part', 'expired'].includes(d.state);
  return doc(d.title, `/staff/to-sign/${d.id}`, [
    { t: 'badges', items: [{ text: STATE_WORD[d.state], tone: DOC_TONE[d.state] }] },
    kv([['Number', d.number], ['Where it stands', stateLine(d, TZ)], ['Made by', d.by], ['Why withdrawn', d.withdrawn_why]]),
    ...(d.state === 'draft' ? [{ t: 'quiet', text: 'Mark the places and send it on the website.' } as Block] : []),
    ...(d.state === 'signed' ? [btn(a('file', 'Download the signed PDF', { kind: 'sign_doc', id: d.id, name: `${d.number} signed` }, 'primary'))] : []),
    section('Who signs', d.signers.map((x) => card([{ t: 'h3', text: x.name }, { t: 'quiet', text: `${x.email}, ${x.signed_at ? `signed ${when(x.signed_at)}` : x.ended ? 'the link has ended' : x.opened_at ? `opened ${when(x.opened_at)}` : d.sent_at ? 'not opened yet' : 'not sent yet'}` },
      live && x.can_remind ? btn(a('remind', 'Send a reminder', { signer: x.id })) : null]))),
    ...(live ? [section('Withdraw it', [{ t: 'quiet', text: 'Its links stop working. A document that everyone signed stays.' },
      form('withdraw', [txt('note', d.any_signed ? 'Why (those who signed read it)' : 'Why (optional)', { required: d.any_signed })], a('withdraw', 'Withdraw', {}, 'danger', 'Withdraw this document?'))])] : [])
  ], { pull: [{ id: 'to-sign', label: 'Documents to sign', to: '/staff/to-sign' }] });
}

// ---- Proposal editor -----------------------------------------------------------------------------------------------------------
export interface PriceItem { id: string; service_slug: string | null; kind: string; name: string; detail: string | null; usd_cents: number | null; cad_cents: number | null; weeks: number | null }
export interface Prop { id: string; status: string; version: number; currency: string; canadian: boolean; summary: string | null; weeks: number | null; deposit_pct: number; discount_cents?: number; discount_code?: string | null; subtotal_cents: number; tax_cents: number; total_cents: number
  sent_at: string | null; expires_at: string | null; accepted_at: string | null; created_by_name: string | null; project_id: string | null; start_by?: string | null; launch_on?: string | null; quiet?: boolean | null; email_id?: string | null
  lines: Array<{ price_item_id: string | null; name: string; detail: string | null; qty: number; unit_cents: number; amount_cents: number }>; milestones: Array<{ title: string; week: number }> }
export interface Editor { enquiry: { id: string; may: boolean; number: string; status: string; project_name: string; services: string[]; budget_band: string | null; chain: string | null; timeline: string | null; lead_id: string | null; assignee_name: string | null }
  client: { name: string | null; email: string | null; country: string | null }; proposals: Prop[]; prices: PriceItem[]; defaults: { deposit_pct: number; canadian: boolean; tax_bp_ca: number; valid_days: number } }
/** Same rows as the website editor: 8 lines and 6 milestones, or one more than it has (src/server/actions/projects.ts reads up to 40). */
export const LINE_ROWS = 8, MS_ROWS = 6;
const proposalForm = (fields: Field[], submit: Act, edit: Prop | null): Block => form('proposal', fields, submit,
  [rowsOf(fields, 'line_', 'Add a line', edit?.lines.length ?? 0), rowsOf(fields, 'ms_', 'Add a milestone', edit?.milestones.length ?? 0)]);
const WRITES = 'The person in Sales who holds the enquiry, or an Admin, writes and changes its proposal.';
export function proposal(e: Editor, id: string, role = ''): ViewDoc {
  const may = e.enquiry.may;
  const live = e.proposals.find((p) => ['draft', 'sent', 'accepted'].includes(p.status)) ?? null;
  const draft = live?.status === 'draft' ? live : null, startLine = live ? staffStartLine(live) : null;
  const sent = live?.status === 'sent' ? live : null, edit = draft ?? sent;
  const missing = may && (!live || draft) ? missingIn(draft, e.client) : [];
  const off = live?.discount_code ? ` (${money(live.subtotal_cents + (live.discount_cents ?? 0), live.currency)} minus ${money(live.discount_cents, live.currency)} with the code ${live.discount_code})` : '';
  const cur = edit?.currency ?? (e.defaults.canadian ? 'cad' : 'usd');
  const priceOpts: Array<[string, string]> = [['', 'Written line'], ...e.prices.map((p): [string, string] => [p.id, `${p.name} (${p.kind}${p.usd_cents ? `, ${money(p.usd_cents, 'usd')}` : ''}${p.cad_cents ? `, ${money(p.cad_cents, 'cad')}` : ''})`]),
    ...(edit?.lines ?? []).filter((l) => l.price_item_id && !e.prices.some((p) => p.id === l.price_item_id)).map((l): [string, string] => [l.price_item_id!, `${l.name} (no longer in the list)`])];
  const old = e.proposals.filter((p) => ['expired', 'withdrawn'].includes(p.status));
  return doc(`Proposal for ${e.enquiry.project_name}`, `/staff/proposals/${id}`, [
    section('The enquiry', [kv([['Client', e.client.name], ['Country', countryName(e.client.country)], ['Budget', e.enquiry.budget_band], ['Chain', e.enquiry.chain], ['Timeline', e.enquiry.timeline], ['Services', e.enquiry.services.join(', ')], ['Owner', e.enquiry.assignee_name ?? 'Open pool']]), leadLink(e.enquiry.lead_id)]),
    live && live.status !== 'draft' ? section(`Proposal v${live.version}`, [{ t: 'badges', items: [{ text: live.status, tone: live.status === 'accepted' ? 'ok' : 'warn' }] },
      { t: 'p', text: stop([`Total ${money(live.total_cents, live.currency)}${live.tax_cents > 0 ? ' with HST' : ''}${off}`, live.sent_at ? `sent ${when(live.sent_at)}` : '', live.status === 'sent' ? `open until ${when(live.expires_at)}` : '', live.accepted_at ? `accepted ${when(live.accepted_at)}` : ''].filter(Boolean).join(', ')) },
      startLine ? { t: 'note', tone: 'warn', text: startLine } : null,
      live.quiet ? { t: 'note', tone: 'warn', text: 'The client was not emailed about this version. Their link shows it already.' } : null,
      live.quiet && live.email_id && may ? btn(a('notice_email', 'Email it now', { id: live.email_id })) : null,
      live.project_id ? go('Open the project', `/staff/projects/${live.project_id}`, 'primary') : null,
      may ? go('See it as the client does', `/staff/proposals/${id}/preview`) : null,
      live.status === 'sent' && role === 'admin' ? signedForm(live.id) : null,
      live.status === 'sent' && may ? form('withdraw', [txt('reason', 'Why (the client sees it)')], a('proposal_withdraw', 'Withdraw the proposal', { id: live.id }, 'danger', 'Withdraw this proposal?')) : null]) : null,
    !may ? (live ? section('What it holds', [
      live.summary ? { t: 'p', text: live.summary } as Block : null, kv([...live.lines.map((l): [string, string] => [`${l.name}${l.qty > 1 ? ` x ${l.qty}` : ''}`, money(l.amount_cents, live.currency)]), ...(live.discount_code ? [[`Discount, code ${live.discount_code}`, `-${money(live.discount_cents, live.currency)}`] as [string, string]] : []), ['Total', money(live.total_cents, live.currency)], ...live.milestones.map((x): [string, string] => [`Week ${x.week}`, x.title])]),
      { t: 'quiet', text: WRITES }]) : { t: 'quiet', text: `No proposal is open. ${WRITES}` })
    : !live || edit ? { ...section(draft ? `Draft v${draft.version}` : sent ? 'Change the proposal' : 'Write the proposal', [
      ...(missing.length ? [list(missing.map((x) => ({ id: x.field, title: x.text, to: x.field === 'client' ? `/staff/leads/${e.enquiry.lead_id}` : '#write' })), '', 'What is still missing')] : []),
      ...(sent ? [{ t: 'p', text: `Change what you need and save. The client keeps the same link: it shows the new version at once, and the old total can no longer be accepted. A line you do not touch keeps its price. The proposal is open for ${e.defaults.valid_days} more days.` } as Block] : []),
      ...(e.prices.length === 0 ? [{ t: 'note', tone: 'warn', text: 'The price list is empty. An Admin adds our real prices in Admin, Prices; until then write each line by hand.' } as Block] : []),
      proposalForm([
        txt('summary', 'What we will do (the client reads this first)', { kind: 'long', value: edit?.summary ?? '' }),
        sel('currency', 'Currency', [['usd', 'USD'], ['cad', 'CAD']], cur),
        txt('deposit_pct', 'Deposit percent', { kind: 'number', value: String(edit?.deposit_pct ?? e.defaults.deposit_pct) }),
        txt('weeks', 'Weeks in all', { kind: 'number', value: edit?.weeks ? String(edit.weeks) : '' }),
        { id: 'canadian', kind: 'switch', label: `Canadian client (HST ${e.defaults.tax_bp_ca / 100} percent)`, value: edit?.canadian ?? e.defaults.canadian },
        ...Array.from({ length: Math.max(LINE_ROWS, (edit?.lines.length ?? 0) + 1) }, (_, i): Field[] => { const l = edit?.lines[i]; return [
          ...(priceOpts.length > 1 ? [sel(`line_item_${i}`, `Line ${i + 1} from the price list`, priceOpts, l?.price_item_id ?? '')] : []),
          txt(`line_name_${i}`, `Line ${i + 1} name`, { value: l && !l.price_item_id ? l.name : '', hint: 'Written line name' }),
          txt(`line_amount_${i}`, `Line ${i + 1} price`, { kind: 'number', value: l && !l.price_item_id ? String(l.unit_cents / 100) : '' }),
          txt(`line_qty_${i}`, `Line ${i + 1} quantity`, { kind: 'number', value: String(l?.qty ?? 1) }),
          ...(l?.detail && !l.price_item_id ? [txt(`line_detail_${i}`, `Line ${i + 1} detail`, { value: l.detail })] : [])]; }).flat(),
        ...Array.from({ length: Math.max(MS_ROWS, (edit?.milestones.length ?? 0) + 1) }, (_, i): Field[] => { const ms = edit?.milestones[i]; return [txt(`ms_title_${i}`, `Milestone ${i + 1}`, { value: ms?.title ?? '' }), txt(`ms_week_${i}`, `Milestone ${i + 1} week`, { kind: 'number', value: ms ? String(ms.week) : '', hint: 'Week' })]; }).flat(),
        ...(sent ? [txt('message', 'Message to the client (goes in the email)', { kind: 'long' }), TELL] : [])
      ], sent ? a('update', 'Save the new version', {}, 'primary') : a('save', 'Save the draft', {}, 'primary'), edit),
      ...(draft ? [{ t: 'p', text: `Draft total: ${money(draft.total_cents, draft.currency)}${draft.tax_cents > 0 ? ` (${money(draft.subtotal_cents, draft.currency)} plus ${money(draft.tax_cents, draft.currency)} HST)` : ''}${off}. Deposit ${draft.deposit_pct} percent.` } as Block,
        go('Preview what you saved', `/staff/proposals/${id}/preview`),
        btn(a('send', 'Send the proposal', { id: draft.id }, 'primary', `It goes to ${e.client.email ?? 'the client'}.`)),
        { t: 'quiet', text: `It goes to ${e.client.email ?? 'the client'}.` } as Block,
        { t: 'quiet', text: `The client has ${e.defaults.valid_days} days to accept. They get one reminder before it closes; a closed proposal goes back to the lead.` } as Block] : [])]), id: 'write' } : null,
    may && edit ? section('Discount code', [edit.discount_code ? { t: 'p', text: `The code ${edit.discount_code} takes ${money(edit.discount_cents, edit.currency)} off.` } : null,
      edit.discount_code ? (sent ? form('code-off', [TELL], a('proposal_code', 'Take the code off', { id: edit.id, do: 'off' })) : btn(a('proposal_code', 'Take the code off', { id: edit.id, do: 'off' }))) : form('code', [txt('code', 'Code', { required: true }), ...(sent ? [TELL] : [])], a('proposal_code', 'Put it on this proposal', { id: edit.id })),
      { t: 'quiet', text: 'One code for each proposal. The client can type one too, before they accept.' }, go('See every code', '/staff/discount-codes')]) : null,
    old.length ? section('Earlier proposals', old.map((p) => card([{ t: 'h3', text: `v${p.version}: ${p.status}` }, kv([['Total', money(p.total_cents, p.currency)], ['Sent', when(p.sent_at)]]),
      !live && may ? btn(a('proposal_reopen', 'Reopen as a new draft', { id: p.id })) : null]))) : null,
    !e.proposals.length && !draft ? { t: 'quiet', text: 'Nothing sent yet for this enquiry.' } : null
  ].filter(Boolean) as Block[]);
}
/** The codes that take money off a proposal (src/app/staff/discount-codes/page.tsx). */
export function discountCodes(r: Codes, role: string): ViewDoc {
  const admin = role === 'admin';
  return doc('Discount codes', '/staff/discount-codes', [
    ...(admin ? [section('Make a code', [form('code', [txt('code', 'Code', { required: true, hint: 'LAUNCH10' }), txt('percent', 'Percent off'), txt('usd', 'Or USD off'), txt('cad', 'Or CAD off'), { id: 'last_day', kind: 'date', label: 'Last day' }, txt('max_uses', 'Times in all', { kind: 'number' }), txt('max_per_client', 'Times for each client', { kind: 'number', value: '1' }),
      txt('min_usd', 'Lowest price in USD'), txt('min_cad', 'Lowest price in CAD'), txt('note', 'What it is for (only staff read it)')], a('discount_code_make', 'Make the code', {}, 'primary')),
      { t: 'quiet', text: 'Write a percent, or an amount. An amount works in the currency you write it in. Leave a limit empty for none. A code never changes later: stop it and make a new one.' }])] : []),
    ...(r.rows.length ? r.rows.map((c) => card([{ t: 'code', text: c.code, copy: true }, { t: 'badges', items: [{ text: CODE_STATE[c.state] ?? c.state, tone: c.state === 'open' ? 'ok' : undefined }, ...(c.source === 'prize' ? [{ text: 'prize' }] : [])] }, { t: 'p', text: c.words }, { t: 'quiet', text: `${codeLimits(c)}${c.by ? `. Made by ${c.by}` : ''}` }, c.note ? { t: 'quiet', text: c.note } : null,
      c.uses.length ? list(c.uses.map((u) => ({ id: u.enquiry_id + u.at, title: u.number, detail: `${when(u.at)}: ${useLine(u)}`, to: `/staff/proposals/${u.enquiry_id}` })), '') : null, c.lead_id ? go('Who won it', `/staff/leads/${c.lead_id}`) : null,
      admin && ['open', 'stopped'].includes(c.state) ? btn(a('discount_code_stop', c.state === 'open' ? 'Stop' : 'Use again', { id: c.id, stop: c.state === 'open' })) : null])) : [{ t: 'quiet', text: `No code exists yet. ${admin ? 'Make the first one above.' : 'An Admin makes them.'}` } as Block]),
    { t: 'quiet', text: prizeLine(r) }]);
}
/** The editor's rows as the website's saveProposal sends them to proposal_save. */
export function proposalParams(enquiryId: string, f: R): R {
  const s = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : f[k] === undefined || f[k] === null ? '' : String(f[k]));
  const lines: Array<Record<string, string>> = [], milestones: Array<Record<string, string>> = [];
  for (let i = 0; i < 40; i++) {
    const item = s(`line_item_${i}`), name = s(`line_name_${i}`).trim(), amount = s(`line_amount_${i}`).trim();
    if (item || name || amount) lines.push({ item_id: item, name, amount, qty: s(`line_qty_${i}`) || '1', detail: s(`line_detail_${i}`) });
    const t = s(`ms_title_${i}`).trim();
    if (t) milestones.push({ title: t, week: s(`ms_week_${i}`) || '0' });
  }
  return { enquiry_id: enquiryId, summary: s('summary'), weeks: s('weeks'), deposit_pct: s('deposit_pct'), canadian: f.canadian === true, currency: s('currency'), lines, milestones, ...('tell' in f ? { tell: f.tell !== false && f.tell !== 'false', message: s('message') } : {}) };
}

// ---- Referrals, Reports, Reviews, Social ---------------------------------------------------------------------------------------
export interface Ref { money: boolean; default_client_bp: number
  partners: Array<{ id: string; code: string; kind: string; name: string; email: string | null; reward_bp: number; active: boolean; sent: number; won: number; owed_cents: number | null; paid_cents: number | null }>
  ready: Array<{ project_id: string; number: string; project: string; partner: string; reward_bp: number; paid_cents: number; currency: string }>
  rewards: Array<{ id: string; partner: string; project: string; number: string; currency: string; base_cents: number; reward_bp: number; amount_cents: number; status: string; created_at: string; paid_at: string | null; pay_note: string | null }> }
const pct = (bp: number) => `${(bp / 100).toFixed(bp % 100 ? 2 : 0)}%`;
export function referrals(r: Ref, role: string): ViewDoc {
  const admin = role === 'admin';
  return doc('Referrals', '/staff/referrals', [
    section(sells(role) ? 'Add a referral partner' : 'Referral partners', [!sells(role) ? { t: 'quiet', text: 'Sales or an Admin adds a partner.' } : form('partner', [txt('name', 'Name', { required: true }), txt('email', 'Email (to tell them about rewards)', { kind: 'email' }),
      ...(admin ? [txt('reward_pct', 'Reward, percent of what the new client pays (0 to 30)', { kind: 'number', value: '0' })] : [])], a('referral_partner_add', 'Add partner', {}, 'primary')),
      { t: 'quiet', text: `A client gets their own link automatically on Account > Rewards at ${r.default_client_bp ? pct(r.default_client_bp) : 'no reward yet (set referral.client_reward_bp in Settings)'}. Share a partner link as tokenrocket.ca/r/CODE.` }]),
    section('Partners and clients who refer', r.partners.length ? r.partners.map((p) => card([{ t: 'h3', text: p.name }, ...(p.active ? [] : [{ t: 'badges', items: [{ text: 'off', tone: 'warn' }] } as Block]),
      kv([['Email', p.email], ['Link code', p.code], ['Kind', p.kind === 'client' ? 'Client' : 'Partner'], ['Reward', p.reward_bp ? pct(p.reward_bp) : 'none'], ['Leads sent', p.sent], ['Won', p.won],
        ...(r.money ? [['Owed', money(p.owed_cents ?? 0, 'usd').replace('USD ', '')], ['Paid', money(p.paid_cents ?? 0, 'usd').replace('USD ', '')]] as Array<[string, string]> : [])]),
      admin ? btn(a('referral_partner_set', p.active ? 'Turn off' : 'Turn on', { id: p.id, active: p.active ? 'false' : 'true' })) : null])) : [{ t: 'quiet', text: 'No partner yet.' }]),
    ...(r.money ? [
      section('Ready for a reward', [{ t: 'quiet', text: "Referred projects whose client has paid. The reward is the partner's rate times what the client has paid so far." },
        ...(r.ready.length ? r.ready.map((x) => card([{ t: 'h3', text: `${x.number} ${x.project}` }, kv([['Partner', x.partner], ['Paid so far', money(x.paid_cents, x.currency)], ['Rate', x.reward_bp ? pct(x.reward_bp) : 'none: an Admin sets it']]),
          x.reward_bp ? btn(a('referral_reward_add', 'Record reward', { project_id: x.project_id }, 'primary')) : null])) : [{ t: 'quiet', text: 'Nothing waits for a reward.' } as Block])]),
      section('Rewards', r.rewards.length ? r.rewards.map((x) => card([{ t: 'h3', text: `${x.partner}: ${money(x.amount_cents, x.currency)}` }, { t: 'badges', items: [{ text: x.status, tone: x.status === 'paid' ? 'ok' : x.status === 'owed' ? 'warn' : undefined }] },
        kv([['Recorded', when(x.created_at)], ['Project', `${x.number} ${x.project}`], ['Reward', `${pct(x.reward_bp)} of ${money(x.base_cents, x.currency)}`], ['Sent', x.paid_at ? `${when(x.paid_at)}${x.pay_note ? `, ${x.pay_note}` : ''}` : '']]),
        x.status === 'owed' ? form(`paid-${x.id}`, [txt('note', 'How and when it was sent', { required: true })], a('referral_reward_decide', 'Mark sent', { id: x.id, to: 'paid' }, 'primary')) : null])) : [{ t: 'quiet', text: 'No reward recorded yet.' }])] : [])
  ]);
}
export interface Rep { weeks: Array<{ week: string; leads: number; won: number; proposals_sent: number; proposals_accepted: number; median_reply_min: number | null }>; sources: Array<{ source: string; leads: number; won: number }>; money: Array<{ month: string; currency: string; cents: number }> }
/** Money made and cost per project and month: totals, then each project with its months. */
const madeBlocks = (m: ProjectMoney): Block => section('Money made and cost by project', [{ t: 'quiet', text: MONEY_HELP },
  form('months', [txt('from', 'First month (YYYY-MM)', { value: m.from }), txt('to', 'Last month (YYYY-MM)', { value: m.to })], a('project_money', 'Show')),
  m.totals.length ? btn(a('file', 'Download (CSV)', { kind: 'project_money', from: m.from, to: m.to })) : { t: 'quiet', text: 'No money in or out in these months.' },
  ...m.totals.map((t): Block => card([{ t: 'h3', text: `Total, ${t.currency.toUpperCase()}` }, kv(sums(t).map((v, i): [string, string] => [SUMS[i]!, v]))])),
  ...m.projects.map((p): Block => card([{ t: 'h3', text: projectName(p) }, kv([...sums(p).map((v, i): [string, string] => [SUMS[i]!, v]), ...m.rows.filter((x) => x.project_id === p.project_id && x.name === p.name && x.currency === p.currency).map((x): [string, string] => [dateWords(x.month), sumsLine(x)])])], p.project_id ? `/staff/projects/${p.project_id}` : undefined)),
  m.months.length ? list(m.months.map((x) => ({ id: x.month + x.currency, title: dateWords(x.month), detail: sumsLine(x), trailing: money(x.left_cents, x.currency) })), '', 'Left by month') : null]);
export function reports(r: Rep, m?: ProjectMoney | null): ViewDoc {
  return doc('Reports', '/staff/reports', [
    m ? madeBlocks(m) : null,
    section('Funnel by week', [list(r.weeks.map((w) => ({ id: w.week, title: `Week of ${w.week}`, detail: `New leads ${w.leads}, won ${w.won}. Proposals sent ${w.proposals_sent}, accepted ${w.proposals_accepted}. Median first reply: ${w.median_reply_min === null ? 'no replies' : waitWords(w.median_reply_min)}` })), '')]),
    section('Where leads came from (90 days)', [list(r.sources.map((s) => ({ id: s.source, title: sourceName(s.source), trailing: `${s.leads} ${s.leads === 1 ? 'lead' : 'leads'}, ${s.won} won` })), 'No leads in the last 90 days.')]),
    r.money.length ? section('Money received by month (after refunds)', [list(r.money.map((m, i) => ({ id: String(i), title: m.month, detail: m.currency.toUpperCase(), trailing: money(m.cents, m.currency) })), '')]) : null
  ].filter(Boolean) as Block[]);
}
export interface Rv { admin: boolean; average: string | null; counts: Record<string, number>
  rows: Array<{ id: string; project: string; number: string; client: string; status: string; rating: number | null; body: string | null; show_name: boolean; show_company?: boolean; asked_at: string; received_at: string | null }>
  ready: Array<{ project_id: string; number: string; project: string; client: string; delivered_at: string | null }> }
// ---- Results reports and case studies (0078) ------------------------------------------------------------------------------------
export interface ReportDesk { remind_days: number; rows: Array<{ project_id: string; number: string; project: string; status: string; lead: string | null; last_week: string | null; last_at: string | null; draft: boolean; due: boolean }> }
export const clientReports = (r: ReportDesk): ViewDoc => doc('Results reports', '/staff/client-reports', [{ t: 'quiet', text: `Each live project gets one report a week from its delivery lead. A report is due after ${r.remind_days} days.` },
  list(r.rows.map((x) => ({ id: x.project_id, title: `${x.number} ${x.project}`, detail: `${x.lead ?? 'No lead'}, ${x.last_week ? `last report week of ${longDate(x.last_week)}` : 'no report yet'}`, ...(x.due ? { badge: { text: 'due', tone: 'bad' as Tone } } : x.draft ? { badge: { text: 'draft', tone: 'warn' as Tone } } : {}), to: `/staff/projects/${x.project_id}/reports` })), 'No project is under way. Reports start when a deposit is paid.')]);
export interface ProjectReportsData { project: { id: string; number: string; project_name: string; status: string; lead: string | null }; may_write: boolean; this_week: string; reports: Report[] }
/** The figure rows of the form: what is there (or carried from the last report with an empty number) and two empty ones. */
function reportForm(id: string, r: Report | null, carried: Report | null, submit: Act): Block {
  const have = r?.figures ?? carried?.figures ?? [], rows = Math.min(have.length + (have.length ? 2 : 3), MAX_FIGURES), params: Record<string, string> = { ...(submit.params as Record<string, string>) };
  have.forEach((f, i) => { if (r) params[`fig_id_${i}`] = f.id; else params[`fig_carried_${i}`] = '1'; });
  const fields = [...Array.from({ length: rows }, (_, i): Field[] => { const f = have[i]; return [txt(`fig_label_${i}`, `Figure ${i + 1}`, { value: f?.label ?? '' }), txt(`fig_value_${i}`, 'Number', { value: r ? f?.value ?? '' : '' }), txt(`fig_unit_${i}`, 'Unit', { value: f?.unit ?? '' }), txt(`fig_source_${i}`, 'Where it comes from (https link or a short note)', { value: f?.source_url ?? f?.source_note ?? '' })]; }).flat(),
    txt('summary', 'What happened this week', { kind: 'long', value: r?.summary ?? '' }), txt('next_steps', 'What is next', { kind: 'long', value: r?.next_steps ?? '' }), ...(r?.status === 'published' ? [txt('note', 'What you corrected and why (the client sees this)', { required: true })] : [])];
  return form(id, fields, { ...submit, params }, [rowsOf(fields, 'fig_', 'Add a figure', have.length)]);
}
export function projectReports(d: ProjectReportsData): ViewDoc {
  const drafts = d.reports.filter((r) => r.status === 'draft'), published = d.reports.filter((r) => r.status === 'published'), open = ['deposit_paid', 'live', 'delivered'].includes(d.project.status);
  return doc(`Results reports for ${d.project.project_name}`, `/staff/projects/${d.project.id}/reports`, [go(d.project.number, `/staff/projects/${d.project.id}`),
    d.may_write ? null : { t: 'quiet', text: `You can read these. The delivery lead (${d.project.lead ?? 'not assigned yet'}) or an Admin writes them.` },
    ...(d.may_write ? drafts.map((r) => section(`Draft: week of ${longDate(r.week_start)}`, [reportForm(`draft-${r.id}`, r, null, a('report_save', 'Save draft', { id: r.id })), btn(a('report_publish', 'Publish to the client', { id: r.id }, 'primary', 'Publish this report as last saved? The client is emailed.')), btn(a('report_discard', 'Throw away', { id: r.id }, 'quiet', 'Throw this draft away?'))])) : []),
    d.may_write && open && !d.reports.some((r) => r.week_start === d.this_week) ? section("This week's report", [{ t: 'quiet', text: 'Each figure needs its source. A listed row with no number is left out. Save the draft, then publish it.' }, reportForm('new', null, d.reports[0] ?? null, a('report_save', 'Save draft', { week: d.this_week }))]) : null,
    ...published.map((r, at) => section(`Week of ${longDate(r.week_start)}`, [kv(r.figures.map((f): [string, unknown] => [f.label, `${figureText(f)}. ${changeText(published, at, f)}. Source: ${sourceText(f)}`])), { t: 'p', text: r.summary }, { t: 'quiet', text: `Next: ${r.next_steps}` },
      ...r.corrections.map((c): Block => ({ t: 'note', tone: 'warn', text: `Corrected ${when(c.at)}: ${c.note}` })), d.may_write && at === 0 ? reportForm(`fix-${r.id}`, r, null, a('report_save', 'Save the correction and tell the client', { id: r.id })) : null])),
    published.length ? null : { t: 'quiet', text: 'Nothing published yet. The client sees a report as soon as you publish it.' }].filter(Boolean) as Block[]);
}
export const caseStudies = (r: CaseList): ViewDoc => doc('Case studies', '/staff/case-studies', [{ t: 'quiet', text: 'Write it, send it to the client, and an Admin publishes it once they approve the exact text. The client can withdraw it at any time.' },
  list(r.rows.map((x) => ({ id: x.id, title: x.title || `${x.number} ${x.project}`, detail: x.number, badge: { text: CASE_STATUS[x.status]?.text ?? x.status, tone: tone(CASE_STATUS[x.status]?.tone) }, to: `/staff/case-studies/${x.id}` })), 'No case study yet. Start one from a delivered project below.'),
  section('Delivered projects without one', r.ready.length ? r.ready.map((x) => card([{ t: 'h3', text: `${x.number} ${x.project}` }, { t: 'quiet', text: `${x.figures} published figures` }, btn(a('case_start', 'Start a case study', { project_id: x.project_id }, 'primary'))])) : [{ t: 'quiet', text: 'No delivered project waits for a case study.' }])]);
export function caseStudy(c: StaffCase): ViewDoc {
  const edit = !['sent', 'published'].includes(c.status), picked = new Set(c.results.map((f) => f.figure_id));
  return doc(c.title || `Case study for ${c.project}`, `/staff/case-studies/${c.id}`, [go(c.number, `/staff/projects/${c.project_id}`), { t: 'badges', items: [{ text: CASE_STATUS[c.status]?.text ?? c.status, tone: tone(CASE_STATUS[c.status]?.tone) }] },
    section('Next step', [{ t: 'p', text: nextStep(c) }, c.client_note ? { t: 'note', tone: 'warn', text: `The client wrote: ${c.client_note}` } : null, c.status === 'sent' ? btn(a('case_take_back', 'Take it back', { id: c.id })) : null,
      c.admin && c.status === 'approved' ? btn(a('case_publish', 'Publish on the site', { id: c.id }, 'primary')) : null, c.admin && c.status === 'published' ? btn(a('case_unpublish', 'Take it off the site', { id: c.id })) : null, c.slug && c.status === 'published' ? go('See it on the site', `/case-studies/${c.slug}`) : null,
      edit ? btn(a('case_send', 'Send to the client', { id: c.id }, 'primary', 'Send the text as last saved to the client?')) : null]),
    section('Results', [kv(c.results.map((f): [string, unknown] => [f.label, figureText(f)]))]),
    edit ? section('The text', [form('case', [txt('title', 'Title (10 to 60 characters)', { value: c.title }), txt('challenge', 'The challenge', { kind: 'long', value: c.challenge }), txt('work', 'What we did', { kind: 'long', value: c.work }), txt('quote', 'Quote (only words the client gave you)', { kind: 'long', value: c.quote }), txt('quote_by', 'Who said it', { value: c.quote_by }),
      ...pickList(c).map((f): Field => ({ id: `fig:${f.id}`, kind: 'switch', label: `${f.label}: ${f.text} (${f.week})`, value: picked.has(f.id) }))], a('case_save', 'Save draft', { id: c.id }))]) : section('The text', [{ t: 'h3', text: c.title }, { t: 'p', text: c.challenge }, { t: 'p', text: c.work }, c.quote ? { t: 'p', text: c.quote } : null])]);
}

/** My page (REQ-115): the website's editor (src/app/staff/my-page). A service is one switch, `svc:<slug>`. */
export function myPage(my: PersonalPageMine & { domain_target: string }, me: { name: string }, services: Array<{ slug: string; title: string }>, photo: string | null): ViewDoc {
  const p = my.page, dom = p?.domain;
  return doc('My page', '/staff/my-page', ([{ t: 'quiet', text: 'Your own page on the site, with the enquiry form. An enquiry sent from it is your lead at once.' },
    my.on ? null : { t: 'note', tone: 'warn', text: 'Personal pages are switched off right now. Ask an Admin.' },
    p?.taken_down ? { t: 'note', tone: 'bad', text: `An Admin took your page down: ${p.taken_down_reason}. Change it, then ask them to allow it again.` } : null,
    p ? section('On the site', [{ t: 'badges', items: [{ text: p.live ? 'Published' : 'Not published', tone: p.live ? 'ok' : undefined }] },
      p.taken_down ? null : btn(p.status === 'live' ? a('page_publish', 'Take it off the site', { live: 'off' }) : a('page_publish', 'Publish my page', { live: 'on' }, 'primary')), p.live ? go('See my page', pagePath(p.handle)) : null]) : null,
    section('The text', [form('page', [txt('name', 'Name', { value: p?.name ?? me.name, required: true }), txt('handle', 'Address after tokenrocket.ca/p/', { value: p?.handle ?? suggestHandle(me.name), required: true }), txt('headline', 'Headline (one line, up to 100 characters)', { value: p?.headline ?? '' }),
      txt('bio', 'About you (up to 800 characters)', { kind: 'long', value: p?.bio ?? '' }), ...services.map((x): Field => ({ id: `svc:${x.slug}`, kind: 'switch', label: x.title, value: !!p?.items.includes(x.slug) }))], a('page_save', 'Save my page', {}, 'primary'))]),
    p ? section('Photo', [photo ? { t: 'image', src: photo, alt: 'Your photo', ratio: 1 } : null, form('photo', [{ id: 'file', kind: 'file', label: 'Your photo (JPG or PNG, up to 5 MB)', accept: 'image/jpeg,image/png', maxBytes: 5 * 1024 * 1024, required: true }], a('photo', 'Save the photo')), photo ? btn(a('photo_remove', 'Remove the photo', {}, 'quiet', 'Remove your photo?')) : null]) : null,
    p && my.own_domain ? section('Your own web address', [form('domain', [txt('domain', 'Your domain (empty removes it)', { value: dom?.name ?? '', hint: 'www.example.com' })], a('page_domain', 'Save the domain')),
      dom ? { t: 'quiet', text: dom.live ? 'It works.' : 'Add these two records where you bought the domain. We look every few minutes.' } : null, dom ? kv([['TXT name', verifyName(dom.name)], ['TXT value', dom.token], ['CNAME name', dom.name], ['CNAME value', my.domain_target]]) : null]) : null] as Array<Block | null>).filter((b): b is Block => !!b));
}
export function reviews(r: Rv): ViewDoc {
  return doc('Reviews', '/staff/reviews', [
    { t: 'stats', items: [{ label: 'Average rating', value: String(r.average ?? 'none yet') }, { label: 'Asked', value: String(r.counts.asked ?? 0) }, { label: 'To decide', value: String(r.counts.received ?? 0) }, { label: 'Published', value: String(r.counts.published ?? 0) }, { label: 'Hidden', value: String(r.counts.hidden ?? 0) }] },
    section('Ready to ask', r.ready.length ? r.ready.map((x) => card([{ t: 'h3', text: `${x.number} ${x.project}` }, kv([['Client', x.client], ['Delivered', x.delivered_at ? when(x.delivered_at) : '']]), btn(a('review_ask', 'Ask for a review', { project_id: x.project_id }, 'primary'))])) : [{ t: 'quiet', text: 'Every delivered project has been asked.' }]),
    section('Reviews', r.rows.length ? r.rows.map((x) => card([{ t: 'h3', text: `${x.number} ${x.project}` }, { t: 'badges', items: [{ text: x.status, tone: x.status === 'published' ? 'ok' : x.status === 'received' ? 'warn' : undefined }] },
      kv([['When', when(x.received_at ?? x.asked_at)], ['Client', x.client], ['Rating', x.rating ? `${x.rating} of 5` : 'waiting']]), x.body ? { t: 'p', text: x.body } : null, x.status === 'asked' ? null : { t: 'quiet', text: x.show_name && x.show_company ? 'First name and company may be shown' : x.show_name ? 'First name may be shown' : x.show_company ? 'Company may be shown' : 'Shown with no name' },
      r.admin && x.status !== 'asked' && x.status !== 'published' ? btn(a('review_decide', 'Publish', { id: x.id, to: 'published' }, 'primary')) : null,
      r.admin && x.status !== 'asked' && x.status !== 'hidden' ? btn(a('review_decide', 'Hide', { id: x.id, to: 'hidden' })) : null])) : [{ t: 'quiet', text: 'No review yet.' }])
  ]);
}
// The social plan (almash REQ-008): the kit's words and rules (REQ-078, @almash/kit/social/model), as the site's page.
export function social(p: SocialPlan): ViewDoc {
  const t = (s: string): Tone | undefined => (s === 'approved' ? 'ok' : s === 'posted' || s === 'rejected' ? undefined : 'warn');
  const month = p.month.slice(0, 7);
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number) as [number, number]; const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.toISOString().slice(0, 7)}-01`; };
  const drafts = p.rows.filter((r) => r.status === 'draft');
  return doc(`Social calendar, ${monthName(p.month)}`, `/staff/social?month=${month}-01`, [
    { t: 'quiet', text: SOCIAL_INTRO }, { t: 'p', text: planSummary(p) },
    drafts.length > 1 ? btn(a('social_decide', `Approve all ${drafts.length} drafts`, { id: drafts[0]!.id, do: 'approve_all' }, 'primary')) : null,
    ...(p.rows.length === 0 ? [{ t: 'quiet', text: SOCIAL_EMPTY } as Block] : p.rows.map((r) => { const can = postActions(r.status); return card([
      { t: 'h3', text: `${dayName(r.day)} at ${r.time}, ${channelName(r.channel)}` }, { t: 'badges', items: [{ text: STATE_WORDS[r.status] ?? r.status, tone: t(r.status) }, { text: formatName(r.format) }] },
      ...(can.includes('save') ? [form(`post-${r.id}`, [txt('title', 'Title', { value: r.pillar }), txt('caption', 'Post text', { kind: 'long', value: r.caption, required: true })], a('social_decide', ACTION_WORDS.save, { id: r.id, do: 'save' }))]
        : [{ t: 'p', text: r.pillar } as Block, { t: 'p', text: r.caption } as Block]),
      ...can.filter((x) => x === 'approve' || x === 'regenerate' || x === 'reject').map((x) => btn(a('social_decide', ACTION_WORDS[x], { id: r.id, do: x }, x === 'approve' ? 'primary' : 'quiet'))),
      can.includes('posted') ? form(`posted-${r.id}`, [txt('url', 'Link to the post (optional)', { hint: 'https://' })], a('social_decide', ACTION_WORDS.posted, { id: r.id, do: 'posted' })) : null,
      r.by ? { t: 'quiet', text: `Decided by ${r.by}` } : null]); }))
  ].filter(Boolean) as Block[], { pull: [{ id: 'prev', label: 'Month before', to: `/staff/social?month=${shift(-1)}` }, { id: 'next', label: 'Month after', to: `/staff/social?month=${shift(1)}` }] });
}

// ---- Tasks, Unanswered, Visitors -----------------------------------------------------------------------------------------------
export interface Task { id: string; title: string; detail: string | null; priority: number; due: string | null; role: string | null; assignee: string | null; url: string | null; created_at: string; snoozed: boolean; mine: boolean }
export function tasks(r: { open: Task[]; done: Array<{ id: string; title: string; done_at: string; url: string | null }>; staff: Array<{ id: string; name: string; role: string }> }, mine: boolean): ViewDoc {
  const ROLES = ['admin', 'sales', 'delivery', 'finance'];
  return doc('Tasks', '/staff/tasks', [
    { t: 'chips', items: [{ label: 'Mine and my role', to: '/staff/tasks', on: !mine }, { label: 'Only mine', to: '/staff/tasks?mine=1', on: mine }] },
    section('Add a task', [form('task', [txt('title', 'What needs doing', { required: true }), { id: 'due', kind: 'date', label: 'Due' }, sel('priority', 'How soon', [['1', 'Urgent'], ['2', 'Normal'], ['3', 'When there is time']], '2'),
      ...(r.staff.length ? [sel('assignee_id', 'Give to', [['', 'Me, or the role chosen'], ...r.staff.map((s): [string, string] => [s.id, `${s.name} (${s.role})`])], ''), sel('role', 'Or give to a whole role', [['', 'No role'], ...ROLES.map((x): [string, string] => [x, x])], '')] : []),
      txt('detail', 'Details (optional)', { kind: 'long' })], a('task_add', 'Add', {}, 'primary'))]),
    { t: 'h2', text: `Open (${r.open.length})` },
    ...(r.open.length ? r.open.map((x) => card([
      ...(x.priority === 1 || x.snoozed ? [{ t: 'badges', items: [...(x.priority === 1 ? [{ text: 'urgent', tone: 'bad' as Tone }] : []), ...(x.snoozed ? [{ text: 'snoozed' }] : [])] } as Block] : []),
      { t: 'h3', text: x.title }, x.detail ? { t: 'quiet', text: x.detail } : null,
      kv([['Due', x.due ?? ''], ['For', x.assignee ?? (x.role ? `Role: ${x.role}` : 'Everyone')], ['Opened', when(x.created_at)]]),
      x.url ? go('Open', x.url) : null, btn(a('todo_close', 'Done', { id: x.id })), btn(a('todo_snooze', 'Tomorrow', { id: x.id, days: 1 }))])) : [{ t: 'quiet', text: 'Nothing to do right now.' } as Block]),
    section('Done in the last 30 days', [list(r.done.map((x) => ({ id: x.id, title: x.title, trailing: when(x.done_at), ...(x.url ? { to: x.url } : {}) })), 'Nothing finished yet.')])
  ], { pull: [{ id: 'mine', label: 'Only mine', to: '/staff/tasks?mine=1' }, { id: 'all', label: 'Mine and my role', to: '/staff/tasks' }] });
}
export interface Waiting { kind: string; id: string; title: string; who: string | null; excerpt?: string; waiting_since: string; waiting_min: number; owner: string | null; late: boolean; url: string }
export function unanswered(r: { leads: Waiting[]; messages: Waiting[]; target_min: number; message_target_min: number }): ViewDoc {
  const all = [...r.leads, ...r.messages].sort((x, y) => Date.parse(x.waiting_since) - Date.parse(y.waiting_since));
  return doc('Unanswered', '/staff/unanswered', [
    { t: 'quiet', text: `A lead should get a first reply within ${waitWords(r.target_min)}. A client message should get an answer within ${waitWords(r.message_target_min)}. Late ones are marked.` },
    list(all.map((x) => ({ id: `${x.kind}:${x.id}`, title: `${x.kind === 'lead' ? 'Lead' : 'Message'}: ${x.title}`, detail: [x.excerpt, x.who, x.owner ?? 'Open pool', `since ${when(x.waiting_since)}`].filter(Boolean).join(', '),
      badge: { text: waitWords(x.waiting_min), tone: x.late ? 'bad' as Tone : undefined }, to: x.url })), 'Nobody is waiting for an answer.')
  ], { live: 10 });
}
export interface Visitor { sid: string; first_at: string; last_at: string; landing: string | null; last_path: string | null; referrer: string | null; utm: Record<string, string>; device: string | null; country: string | null; pages: number; score: number; level: string; lead_id: string | null; live: boolean }
/** The Live map of the website's Visitors page where the app can draw streets; an older app draws a dot a country. The countries as rows either way. */
export function visitorMap(m: { rows: Array<{ country: string; live: number; day: number; hot: number }>; unknown: number }, map?: { site: string; data: unknown }): Block[] {
  if (!m.rows.length && !map) return [{ t: 'quiet', text: `No visits with a known country in the last 24 hours.${m.unknown ? ` ${m.unknown} came without one.` : ''}` }];
  const { dots: d, unplaced } = dots(m.rows);
  const total = m.rows.reduce((n, r) => n + r.day, 0), live = m.rows.reduce((n, r) => n + r.live, 0);
  return [{ t: 'map', w: MAP_W, h: MAP_H, dots: d, ...(map ? { live: { site: map.site, home: WORLD, area: 'World', words: { lead: 'Lead', order: 'Project' }, data: map.data, ask: '/live-map' } } : {}), alt: `Visitor map: ${total} visits from ${m.rows.length} countries in the last 24 hours, ${live} on the site now`,
    caption: `Red dots have someone on the site now. A thicker ring marks strong interest. Dot size follows the visits in the last 24 hours. Tap a dot for its numbers.${m.unknown ? ` ${m.unknown} visits came without a country.` : ''}` },
  list([...m.rows].sort((x, y) => y.day - x.day).map((c) => ({ id: c.country, title: nameOf(c.country), detail: `${c.live} on the site now, ${c.day} in the last 24 hours, ${c.hot} strong interest`, ...(c.live ? { badge: { text: `${c.live} live`, tone: 'ok' as Tone } } : {}) })), ''),
  ...(unplaced.length ? [{ t: 'quiet', text: `Listed above but not drawn: ${unplaced.map((r) => r.country).join(', ')}.` } as Block] : [])];
}
export function visitors(r: { rows: Visitor[] }, m: { rows: Array<{ country: string; live: number; day: number; hot: number }>; unknown: number }, map?: { site: string; data: unknown }): ViewDoc {
  const item = (v: Visitor): Item => ({ id: v.sid, title: `${v.utm?.source || v.referrer || 'Direct'}: ${v.landing || v.last_path || '/'}`, detail: [v.live ? 'live' : when(v.last_at), v.last_path && v.last_path !== v.landing ? `last ${v.last_path}` : '', pagesWord(v.pages), v.device, countryName(v.country)].filter(Boolean).join(', '),
    badge: { text: `${v.level} ${v.score}`, tone: tone(v.level) }, ...(v.lead_id ? { to: `/staff/leads/${v.lead_id}` } : {}) });
  const live = r.rows.filter((v) => v.live);
  return doc('Visitors', '/staff/visitors', [
    section('Live map', visitorMap(m, map)),
    list(live.map(item), 'Nobody is on the site right now.', `On the site now (${live.length})`),
    list(r.rows.filter((v) => !v.live).map(item), 'No visits recorded yet.', 'Recent visits')
  ], { live: 10 });
}

// ---- data checks (REQ-029): the same list and answers as /staff/data-checks and the project page's pop-up
export interface CheckIssue { key: string; severity: string; message: string; fix: string }
export interface CheckRow { id: string; number?: string; name: string; company?: string | null; project_id?: string; issues: CheckIssue[]; reminded_at: string | null }
const checkCard = (i: CheckIssue, subjectId: string): Block => card([{ t: 'badges', items: [{ text: i.severity === 'blocking' ? 'must fix' : 'check', tone: i.severity === 'blocking' ? 'bad' : 'warn' }] },
  { t: 'p', text: i.message }, { t: 'quiet', text: i.fix },
  i.severity !== 'blocking' ? btn(a('data_check_answer', 'Remind me later', { key: i.key, subject_id: subjectId, answer: 'later' })) : null,
  i.severity !== 'blocking' ? form(`dc-${i.key}-${subjectId}`, [txt('reason', 'Why it is correct', { required: true })], a('data_check_answer', 'It is correct', { key: i.key, subject_id: subjectId, answer: 'correct' })) : null]);
const remindBtn = (subject: 'client' | 'project', id: string) => btn(a('data_check_remind', 'Email the client what to fix', { id, subject }));
/** The project page's check section: the project's own checks and its client's. */
export function projectChecks(issues: CheckIssue[] | undefined, projectId: string, clientId: string): Block | null {
  if (!issues?.length) return null;
  return section(issues.some((i) => i.severity === 'blocking') ? 'Fix before going on' : 'Please check', [...issues.map((i) => checkCard(i, i.key.startsWith('project_') ? projectId : clientId)), remindBtn('project', projectId)]);
}
export function dataChecks(d: { projects: CheckRow[]; clients: CheckRow[] }): ViewDoc {
  const rows = (list: CheckRow[], subject: 'client' | 'project') => list.map((r) => card([{ t: 'h3', text: subject === 'project' ? `${r.number} ${r.name}` : [r.name, r.company].filter(Boolean).join(', ') },
    r.reminded_at ? { t: 'quiet', text: `Last reminder ${stop(when(r.reminded_at))}` } : null, ...r.issues.map((i) => checkCard(i, r.id)), remindBtn(subject, r.id),
    subject === 'project' ? go('Open the project', `/staff/projects/${r.id}`) : r.project_id ? go('Open the project', `/staff/projects/${r.project_id}`) : null]));
  return doc('Data checks', '/staff/data-checks', [
    { t: 'quiet', text: 'Details that are missing or do not match. Must fix ones stop the work; the others are warnings to check with the client.' },
    section('Projects', d.projects.length ? rows(d.projects, 'project') : [{ t: 'quiet', text: 'Every project under way checks out.' }]),
    section('Clients', d.clients.length ? rows(d.clients, 'client') : [{ t: 'quiet', text: 'Every client with a project under way checks out.' }])
  ]);
}
