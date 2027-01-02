import 'server-only';
import { HALF_HOURS, clock } from '@almash/kit/alerts';
import { VIEWS, isDay, isView, ledgerTables } from '@almash/kit/ledger';
import { learnError } from '@almash/kit/learn';
import { staffAction } from '@almash/kit/chat';
import { sendLeadEmail } from '@almash/kit/email';
import { figureRows } from '@/features/reports/rows';
import { CONSENT_TEXT, prepareContent } from '@almash/kit/esign';
import { DbError, rpc } from '@/lib/db/repo';
import { torontoToday } from '@/lib/dates';
import { env } from '@/lib/env';
import { freshSite, site as siteData } from '@/lib/site';
import { isLinkToken, linkTokenHash, newLinkToken } from '@/lib/link-token';
import { learn } from '@/features/learn/server';
import { staffDbFor } from '../chat';
import { kickEmail } from '../email-pipeline';
import { investorDeps } from '../investor';
import { refuse, view, type Ctx } from './index';
import type { ActResult, ViewDoc } from '@almash/kit/native-app/view';
import { mobileDoor } from './staff-auth';
import * as V from './staff-views';
import { bugShots, staffFile, staffFileLink } from './staff-files';
import { liveMap } from '../live-map';
import { doorParams } from './staff-views';
import { agentOverview } from '../agents';
import { agentActs } from './agents';
import { agentsDoc } from './agents-view';
import { inboxActs, inboxView, mail_customer } from './inbox';
import type { MailRow } from '@almash/kit/mail-in/MailList';
import { findInDoc } from './find-in-doc';
import type { StepFix } from '@/features/projects/step-fix';
import { isRefusal, signDocs } from '../sign-docs';
import type { DocRow, DocView } from '@almash/kit/sign-docs';
import { saveExpense } from '../expense-receipts';
import type { ProjectMoney } from '@/features/portal/project-money';
import { bugPicture, sendBugReport } from './staff-bug';
import { saveSignedCopy } from '../signed-copy';
import { proposalPreviewDoc, type Proposal } from './account-build';
import { savePagePhoto, savePagePhotoOnce, type MyPage } from '../personal-page';

// Views for the staff area (REQ-094): one per page in src/app/staff, built from the same door reads the page makes. Every
// act is one of the page's Do forms: the same door name, call (staff_do, or admin_do where the page says admin) and
// params. The database decides who may do what; a refusal comes back in its own words.

type Call = 'staff_do' | 'admin_do';
const me = (c: Ctx) => c.staff!;
const read = <T>(c: Ctx, name: string, params: Record<string, unknown> = {}) => mobileDoor<T>(me(c), 'staff_read', name, params);
const act = (name: string, o: { call?: Call; ints?: string[]; to?: (c: Ctx) => string; params?: (c: Ctx) => Record<string, unknown> } = {}) => async (c: Ctx): Promise<ActResult> => {
  const r = await mobileDoor<{ note?: string } | null>(me(c), o.call ?? 'staff_do', name, o.params ? o.params(c) : doorParams(c.body, o.ints));
  return { message: r?.note ?? 'Saved.', ...(o.to ? { to: o.to(c) } : {}) };
};
const UUID = /^[0-9a-f-]{36}$/;
const uuid = (c: Ctx) => { const id = c.params.id ?? ''; if (!UUID.test(id)) refuse('not_found', 'That does not exist.', 404); return id; };
/** The website's Email box (LeadEmailBox), on a lead and on a client: made in our look on the server, then the same door call. */
export async function emailAct(c: Ctx, name: 'lead_email' | 'client_email', id: string): Promise<ActResult> {
  const by = await read<{ name: string }>(c, 'whoami');
  const r = await sendLeadEmail({ brand: investorDeps().brand, id, subject: String(c.body.subject ?? ''), body: String(c.body.body ?? ''), from: by.name, send: (p) => mobileDoor(me(c), 'staff_do', name, p), refusal: (e) => (e instanceof DbError ? e.message : null) });
  return r.ok ? { message: r.message } : refuse('refused', r.message, 422);
}
const todo = { todo_close: act('todo_close'), todo_snooze: act('todo_snooze', { ints: ['days'] }) };

// the academy gate (src/features/portal/shell.tsx): until a gated person's path is passed, only the academy and the guide open
const gate = (get: (c: Ctx) => Promise<ViewDoc>) => async (c: Ctx): Promise<ViewDoc> => {
  if ((await learn.gate(me(c).id).catch(() => null))?.blocked) return { title: 'Academy first', path: '/staff/academy', blocks: [{ t: 'p', text: 'Pass your academy path first. Until then only the academy and the guide open.' }, { t: 'button', label: 'Open the academy', to: '/staff/academy', kind: 'primary' }] };
  return get(c);
};
// pages that grow into long lists: each has a search bar over the rows it holds
const LONG = new Set(['/staff/leads', '/staff/leads/origins', '/staff/enquiries', '/staff/tasks', '/staff/unanswered', '/staff/invoices', '/staff/expenses', '/staff/payments', '/staff/approvals', '/staff/activity', '/staff/visitors',
  '/staff/reviews', '/staff/referrals', '/staff/bug-reports', '/staff/data-checks', '/staff/guide', '/staff/to-sign']);
const staff = (route: string, get: (c: Ctx) => Promise<ViewDoc>, acts?: Record<string, (c: Ctx) => Promise<ActResult>>, open = false) => {
  const page = LONG.has(route) ? async (c: Ctx) => findInDoc(await get(c), c.query.get('q')) : get;
  view({ route, auth: 'staff', get: open ? page : gate(page), acts });
};

staff('/staff', async (c) => {
  const role = me(c).role, part = <T>(name: string, params?: Record<string, unknown>) => read<T>(c, name, params).catch(() => null);
  const [me_, counts, waiting, todos, live, money, behind] = await Promise.all([part<{ roles?: string[] }>('whoami'), part<V.Today>('today'), part<V.TodayIn['waiting']>('unanswered'), part<{ rows: V.TodayIn['todos'] }>('todos', { limit: 200 }), part<V.TodayIn['live']>('live'),
    role === 'admin' || role === 'finance' ? part<V.TodayIn['money']>('money') : undefined, role === 'finance' ? null : part<{ rows: unknown[] }>('projects', { status: 'late', limit: 200 })]);
  return V.today({ role, today: torontoToday(), counts, waiting, todos: todos?.rows ?? null, late_projects: behind?.rows.length, live, money: money as V.TodayIn['money'], other: me_?.roles?.find((r) => r !== role) });
}, { ...todo, role_switch: act('role_switch', { to: () => '/staff' }) });
staff('/staff/activity', async (c) => V.activity(await read(c, 'activity', { limit: 100 })));
staff('/staff/agents', async (c) => agentsDoc(await agentOverview(me(c).id), '/staff/agents'), agentActs);
staff('/staff/academy', async (c) => V.academy(await learn.home(me(c).id) as unknown as V.AcademyHome), undefined, true);
staff('/staff/academy/:slug', async (c) => {
  const slug = c.params.slug ?? '';
  let s: V.StudySection | null = null, refused: string | null = null;
  try { s = await learn.section(me(c).id, slug) as unknown as V.StudySection; } catch (e) { refused = learnError(e); }
  return V.study(s, refused, env.appUrl, slug);
}, {
  seen: async (c) => { const l = c.body.lesson; if (typeof l !== 'string') refuse('bad_request', 'That lesson was not found.'); try { await learn.seen(me(c).id, l as string); } catch (e) { refuse('refused', learnError(e)); } return {}; },
  quiz: async (c) => {
    const total = Number(c.body.total), slug = String(c.params.slug ?? '');
    const answers = Number.isInteger(total) && total > 0 && total <= 200 ? Array.from({ length: total }, (_, i) => String(c.body[`q${i}`] ?? '')) : [];
    if (!answers.length || answers.some((v) => !/^\d{1,2}$/.test(v))) refuse('bad_request', 'Answer every question, then send your answers.');
    try { await learn.attempt(me(c).id, slug, answers.map(Number)); } catch (e) { refuse('refused', learnError(e)); }
    return {};
  }
}, true);
staff('/staff/accounting', async (c) => {
  const g = (k: string) => c.query.get(k) ?? '';
  const view = isView(g('view')) ? g('view') : 'tb';
  const q = { view, ...(isDay(g('from')) ? { from: g('from') } : {}), ...(isDay(g('to')) ? { to: g('to') } : {}), ...(/^\d{4}$/.test(g('account')) ? { account: g('account') } : {}) };
  let d: Record<string, unknown> | null = null, error = '';
  try { d = await read<Record<string, unknown>>(c, 'accounting', q); } catch (e) { error = e instanceof DbError ? e.message : 'The books could not be read.'; }
  return V.accounting({ d, error, view, views: VIEWS, tables: d ? ledgerTables(d, false, { party: 'Client', payee: 'Client' }) : [], account: g('account') });
}, {
  show: async (c) => {
    const s = (k: string) => (typeof c.body[k] === 'string' ? (c.body[k] as string) : '');
    const view = isView(s('view')) ? s('view') : 'tb';
    return { to: `/staff/accounting?${new URLSearchParams({ view, ...(isDay(s('from')) ? { from: s('from') } : {}), ...(isDay(s('to')) ? { to: s('to') } : {}), ...(/^\d{4}$/.test(s('account')) ? { account: s('account') } : {}) })}` };
  },
  ledger_entry: act('ledger_entry'), ledger_period: act('ledger_period'), file: staffFile
});
staff('/staff/alerts', async (c) => {
  const [r, pr] = await Promise.all([read<Parameters<typeof V.alerts>[0]>(c, 'alerts', { limit: 100 }), read<V.AlertPrefs>(c, 'alert_prefs')]);
  return V.alerts(r, pr, HALF_HOURS, clock);
}, { alert_read: act('alert_read'), my_emails_save: act('my_emails_save'), alert_prefs_save: act('alert_prefs_save', { ints: ['quiet_from', 'quiet_until', 'focus_minutes'] }) });
staff('/staff/approvals', async (c) => V.approvals(await read(c, 'approvals', {}), me(c).role), {
  refund_decide: act('refund_decide', { call: 'admin_do' }), refund_sent: act('refund_sent')
});
staff('/staff/bug-reports', async (c) => {
  const s = c.query.get('status') ?? '';
  const st = ['new', 'triaged', 'fixed', 'wont_fix', 'open'].includes(s) ? s : 'open';
  return V.bugReports(await read(c, 'bug_reports', { status: st, mine: true }), st);
}, { report: sendBugReport, picture: bugPicture });
staff('/staff/bug-reports/:id', async (c) => {
  const b = await read<V.Bug | null>(c, 'bug_reports', { id: uuid(c) }).catch(() => null);
  return b ? V.bugReport(b, await bugShots(me(c), b.id, b.screenshots?.length ?? 0)) : refuse('not_found', 'That report was not found.', 404);
});

const chatCall = async (c: Ctx, body: Record<string, unknown>) => staffAction(staffDbFor((call, name, p) => mobileDoor(me(c), call, name, p)), me(c).id, body) as Promise<Record<string, unknown>>;
const chatAct = (action: string) => async (c: Ctx): Promise<ActResult> => {
  const id = String(c.body.id ?? '');
  const r = await chatCall(c, { action, id, ...(typeof c.body.body === 'string' ? { body: c.body.body.slice(0, 4000) } : {}) });
  if (r.ok === false) refuse('refused', String(r.error ?? 'That did not work.'));
  return {};
};
staff('/staff/chat', async (c) => {
  const id = c.query.get('id') ?? '';
  const s = c.query.get('status') ?? '';
  const filter = ['open', 'waiting', 'mine', 'closed'].includes(s) ? s : 'open';
  const inbox = await chatCall(c, { action: 'inbox', status: filter });
  const thread = UUID.test(id) ? await chatCall(c, { action: 'thread', id }) : null;
  const err = (thread && !thread.id ? thread.error : null) ?? (inbox.ok === false ? inbox.error : null);
  return V.chat(Array.isArray(inbox.chats) ? (inbox.chats as V.ChatRow[]) : [], filter, thread?.id ? (thread as unknown as V.ChatThread) : null, err ? String(err) : undefined);
}, {
  take: chatAct('take'), release: chatAct('release'), close: chatAct('close'), reopen: chatAct('reopen'),
  send: async (c) => chatAct(c.body.note === true ? 'note' : 'reply')(c)
});
staff('/staff/enquiries', async (c) => {
  const s = c.query.get('status') ?? '', status = V.ENQUIRY_STATUSES.includes(s) ? s : '';
  return V.enquiries(await read(c, 'enquiries', { limit: 100, ...(status ? { status } : {}) }), status);
}, { enquiry_status: act('enquiry_status') });
staff('/staff/guide', async (c) => V.guide(await learn.guides(me(c).id) as unknown as V.GuideRead[], c.query.get('portal') ?? undefined), undefined, true);

const leadActs = { lead_claim: act('lead_claim', { to: (c) => `/staff/leads/${String(c.body.id ?? '')}` }) };
staff('/staff/leads', async (c) => {
  const asked = V.leadsTab({ tab: c.query.get('tab'), status: c.query.get('status') }), quiet = ['admin', 'sales'].includes(me(c).role);
  if (asked === 'quiet' && quiet) return V.leadsQuiet(await read(c, 'leads_quiet', {}), me(c).role);
  if (asked === 'aside' && quiet) { const before = c.query.get('before') ?? ''; return V.leadsAside((await read<{ rows: MailRow[] }>(c, 'mail_aside', Number.isNaN(Date.parse(before)) ? {} : { before })).rows, me(c).role); }
  const tab = asked === 'quiet' || asked === 'aside' ? 'pool' : asked;
  const status = c.query.get('status') ?? '';
  return V.leads(await read(c, 'leads', { pool: tab === 'pool', mine: tab === 'mine', ...(/^[a-z]+$/.test(status) ? { status } : {}), limit: 200 }), tab, me(c).role);
}, { ...leadActs, mail_customer, lead_away: act('lead_away'), leads_follow_up: act('leads_follow_up', { params: (c) => V.quietIds(c.body) }) });
staff('/staff/leads/origins', async (c) => {
  const [o, d] = await Promise.all([read<Parameters<typeof V.leadOrigins>[0]>(c, 'lead_origins', {}), read<Parameters<typeof V.leadOrigins>[1]>(c, 'lead_dupes', {})]);
  return V.leadOrigins(o, d);
}, { lead_merge: act('lead_merge') });
staff('/staff/leads/:id', async (c) => {
  const l = await read<V.Lead | null>(c, 'lead', { id: uuid(c) });
  return l ? V.lead(l, me(c).role) : refuse('not_found', 'That lead was not found.', 404);
}, {
  ...leadActs, lead_release: act('lead_release'), lead_hold: act('lead_hold', { ints: ['minutes'] }), lead_phone_ask: act('lead_phone_ask'),
  lead_phone_hide: act('lead_phone_hide', { call: 'admin_do' }), lead_phone_unlock: act('lead_phone_unlock', { call: 'admin_do' }),
  enquiry_answer: act('enquiry_answer'), lead_finish_link: act('lead_finish_link'),
  lead_status: act('lead_status'), lead_note: act('lead_note'),
  lead_email: (c) => emailAct(c, 'lead_email', uuid(c))
});
staff('/staff/live', async (c) => V.live(await read(c, 'live')));
staff('/staff/inbox', inboxView, inboxActs);
staff('/staff/messages', inboxView, inboxActs);   // the old page of messages: links in alerts of phones still open it
staff('/staff/money', async (c) => V.moneyDesk(await read(c, 'money')));
staff('/staff/notifications', async (c) => V.notifications(await read(c, 'notify_prefs', {})), { notify_prefs_set: act('notify_prefs_set', { params: (c) => V.notifyParams(c.body) }) });
staff('/staff/invoices', async (c) => V.invoices(await read(c, 'invoices', { limit: 200, ...(c.query.get('on') ? { on: c.query.get('on') } : {}) }), env.appUrl), {
  invoice_remind: act('invoice_remind'), invoice_stop: act('invoice_stop'), invoice_direct: act('invoice_direct'), invoice_credit: act('invoice_credit'), invoice_void: act('invoice_void'), invoice_record_payment: act('invoice_record_payment'), refund_ask: act('refund_ask'), notice_email: act('notice_email'), file: staffFile });
staff('/staff/payments', async (c) => V.payments(await read(c, 'payments', { limit: 200, ...(c.query.get('on') ? { on: c.query.get('on') } : {}) }), c.query.get('on')), { payment_fix: act('payment_fix'), notice_email: act('notice_email'), crypto_transfer_link: act('crypto_transfer_link'), crypto_transfer_ignore: act('crypto_transfer_ignore'), crypto_extra_settle: act('crypto_extra_settle'), file: staffFile });
/** The website's upload (src/app/api/admin/signed-copy): the same checks, then the same door call. */
const signedOutside = async (c: Ctx): Promise<ActResult> => {
  if (me(c).role !== 'admin') return refuse('refused', 'This action is for administrators only.', 403);
  const g = (k: string) => String(c.body[k] ?? '');
  const r = await saveSignedCopy(me(c).id, { proposal_id: g('proposal_id'), signed_on: g('signed_on'), why: g('why') }, c.body.file);
  return r.ok ? { message: 'It counts as signed now. The client gets an email.' } : refuse('refused', r.message, 422);
};
/** A fresh link to the payment page of an open invoice (the website's payLink), in a screen of its own so it can be copied. */
const invoiceLink = async (c: Ctx): Promise<ActResult> => {
  const token = newLinkToken();
  const r = await mobileDoor<{ days: number }>(me(c), 'staff_do', 'invoice_link', { invoice_id: String(c.body.invoice_id ?? ''), token_sha256: await linkTokenHash(token) });
  return { message: `The link works for ${r.days} days. Send it to this client only.`, to: `/staff/projects/${uuid(c)}?pay=${token}` };
};
staff('/staff/projects', async (c) => {
  const s = c.query.get('status') ?? '';
  const q = { status: V.PROJECT_TABS.some(([k]) => k === s) ? s : 'now', q: (c.query.get('q') ?? '').slice(0, 60), mine: c.query.get('mine') === '1' };
  return V.projects(await read(c, 'projects', { ...q, limit: 200 }), q);
});
staff('/staff/projects/:id', async (c) => {
  const p = await read<V.Project>(c, 'project', { id: uuid(c) }) ?? refuse('not_found', 'That does not exist.', 404);
  // who works with this client reads what they wrote everywhere: the database decides, as on the website's page
  const inbox = me(c).role !== 'finance' && await read(c, 'inbox', { what: 'history', person: p.client_id, only: 'work' }).then(() => true, () => false);
  const pay = c.query.get('pay');
  const d = V.project(p, me(c).role, c.query.get('milestone'), inbox);
  return isLinkToken(pay) ? { ...d, blocks: [{ t: 'card', blocks: [{ t: 'h2', text: 'The pay link' }, { t: 'code', text: `${env.appUrl}/pay/${pay}`, copy: true }, { t: 'quiet', text: 'It opens one invoice. Send it to this client only.' }] }, ...d.blocks] } : d;
}, {
  project_assign: act('project_assign'), project_status: act('project_status'), review_ask: act('review_ask'), milestone_deliver: act('milestone_deliver'), milestone_save: act('milestone_save'), milestone_change: act('milestone_change'),
  invoice_link: invoiceLink, invoice_remind: act('invoice_remind'), invoice_stop: act('invoice_stop'), sow_signed_outside: signedOutside,
  invoice_record_payment: act('invoice_record_payment'), invoice_void: act('invoice_void'), invoice_other: act('invoice_other'), refund_ask: act('refund_ask'), change_quote: act('change_quote'), notice_email: act('notice_email'), project_message: act('project_message'), file: staffFile, client_email: (c) => emailAct(c, 'client_email', String(c.body.id ?? '')),
  data_check_answer: act('data_check_answer'), data_check_remind: act('data_check_remind')
});
staff('/staff/data-checks', async (c) => V.dataChecks(await read(c, 'data_checks')), { data_check_answer: act('data_check_answer'), data_check_remind: act('data_check_remind') });
// a reminder and a withdrawal: the email goes out with the change, and staff read at once when it cannot
const docAct = (what: 'remind' | 'withdraw', done: string) => async (c: Ctx): Promise<ActResult> => {
  const r = await signDocs.act(me(c), uuid(c), { what, signer: String(c.body.signer ?? ''), note: String(c.body.note ?? '') });
  if (!r.ok) return refuse('refused', r.message, 422);
  return { message: r.lost?.length ? `Saved, but the email to ${r.lost.join(' and ')} did not go out. Check the address.` : done };
};
staff('/staff/to-sign', async (c) => V.toSign(await read<DocRow[]>(c, 'sign_docs')));
staff('/staff/to-sign/:id', async (c) => V.docToSign(await read<DocView>(c, 'sign_doc', { id: uuid(c) }).catch((e: unknown) => isRefusal(e) ? refuse('not_found', 'That document was not found.', 404) : Promise.reject(e))),
  { remind: docAct('remind', 'Reminder sent.'), withdraw: docAct('withdraw', 'Withdrawn. Its links do not work any more.'), file: staffFile });
staff('/staff/proposals/:id', async (c) => { const id = uuid(c); return V.proposal(await read<V.Editor>(c, 'proposal_editor', { enquiry_id: id }) ?? refuse('not_found', 'That does not exist.', 404), id, me(c).role); }, {
  // the two website server actions (src/server/actions/projects.ts saveProposal and sendProposal), same door calls
  save: act('proposal_save', { params: (c) => V.proposalParams(uuid(c), c.body) }),
  update: async (c) => { const r = await act('proposal_update', { params: (x) => V.proposalParams(uuid(x), x.body) })(c); await kickEmail().catch(() => undefined); return r; }, notice_email: act('notice_email'),
  send: async (c) => {
    const token = newLinkToken();
    await mobileDoor(me(c), 'staff_do', 'proposal_send', { id: String(c.body.id ?? ''), token, token_sha256: await linkTokenHash(token) });
    await kickEmail();
    return { message: 'Saved.' };
  },
  proposal_withdraw: act('proposal_withdraw'), proposal_reopen: act('proposal_reopen'), proposal_code: act('proposal_code'), sow_signed_outside: signedOutside
});
staff('/staff/proposals/:id/preview', async (c) => {   // the page of the client, with nothing in it to press
  const id = uuid(c), v = await read<(Proposal & { preview: string }) | null>(c, 'proposal_preview', { enquiry_id: id }) ?? refuse('not_found', 'That does not exist.', 404);
  const agreement = v.sow ? await rpc<{ title: string; version: number; body: string } | null>('agreement_current', { p_kind: 'sow' }) : null;
  return proposalPreviewDoc(v, id, agreement && v.sow ? await prepareContent(agreement, v.sow).catch(() => null) : null, CONSENT_TEXT);
});
staff('/staff/discount-codes', async (c) => V.discountCodes(await read(c, 'discount_codes'), me(c).role), { discount_code_make: act('discount_code_make', { call: 'admin_do' }), discount_code_stop: act('discount_code_stop', { call: 'admin_do' }) });
staff('/staff/referrals', async (c) => {
  return V.referrals(await read<V.Ref>(c, 'referrals'), me(c).role);
}, { referral_partner_add: act('referral_partner_add', { params: (c) => { const { reward_pct, ...p } = doorParams(c.body); return reward_pct === undefined ? p : { ...p, reward_bp: Math.round(Number(reward_pct) * 100) }; } }), referral_partner_set: act('referral_partner_set', { call: 'admin_do' }), referral_reward_add: act('referral_reward_add'), referral_reward_decide: act('referral_reward_decide') });
const months = (from: unknown, to: unknown) => ({ from: typeof from === 'string' ? from.slice(0, 7) : '', to: typeof to === 'string' ? to.slice(0, 7) : '' });
staff('/staff/reports', async (c) => {
  const sees = ['admin', 'finance'].includes(me(c).role);
  const [r, m] = await Promise.all([read<V.Rep>(c, 'reports'), sees ? read<ProjectMoney>(c, 'project_money', months(c.query.get('from'), c.query.get('to'))) : null]);
  return V.reports(r, m);
}, { file: staffFile, project_money: async (c) => { const q = months(c.body.from, c.body.to); await read(c, 'project_money', q); return { to: `/staff/reports?${new URLSearchParams(q)}` }; } });
const expense = (name: 'expense_add' | 'expense_receipt_add') => async (c: Ctx): Promise<ActResult> => {
  const r = await saveExpense(me(c), name, doorParams(c.body), c.body.file);
  return r.ok ? { message: r.note ?? 'Saved.' } : refuse('refused', r.message, 422);
};
staff('/staff/expenses', async (c) => V.expenses(await read(c, 'expenses', { limit: 200, ...(c.query.get('on') ? { on: c.query.get('on') } : {}), ...(c.query.get('status') ? { status: c.query.get('status') } : {}) }), c.query.get('on')), {
  expense_add: expense('expense_add'), expense_receipt_add: expense('expense_receipt_add'), expense_decide: act('expense_decide'), expense_paid_back: act('expense_paid_back'), expense_void: act('expense_void'),
  expense_recurring_add: act('expense_recurring_add'), expense_recurring_stop: act('expense_recurring_stop'), file: staffFile });
staff('/staff/client-reports', async (c) => V.clientReports(await read(c, 'client_reports')));
staff('/staff/projects/:id/fix', async (c) => V.stepFix(await read<StepFix>(c, 'step_fix', { id: uuid(c), step: c.query.get('step') ?? 'project' }).catch((e: unknown) => isRefusal(e) ? refuse('not_found', 'That step was not found.', 404) : Promise.reject(e))), {
  step_fix: act('step_fix', { to: (c) => `/staff/projects/${uuid(c)}`, params: (c) => ({ ...doorParams(c.body), id: uuid(c) }) })
});
staff('/staff/projects/:id/reports', async (c) => V.projectReports(await read(c, 'project_reports', { project_id: uuid(c) })), {
  report_save: act('report_save', { params: (c) => { const b = c.body, g = (k: string) => String(b[k] ?? ''); return { project_id: uuid(c), id: g('id'), week: g('week'), summary: g('summary'), next_steps: g('next_steps'), note: g('note'), figures: figureRows(g) }; } }),
  report_publish: async (c) => { const r = await act('report_publish')(c); await kickEmail().catch(() => undefined); return r; }, report_discard: act('report_discard') });
staff('/staff/case-studies', async (c) => V.caseStudies(await read(c, 'case_studies')), { case_start: act('case_start') });
const site = (run: (c: Ctx) => Promise<ActResult>) => async (c: Ctx) => { const r = await run(c); freshSite(); return r; };
staff('/staff/case-studies/:id', async (c) => V.caseStudy(await read(c, 'case_study', { id: uuid(c) })), {
  case_save: act('case_save', { params: (c) => { const b = c.body, g = (k: string) => String(b[k] ?? ''); return { id: uuid(c), title: g('title'), challenge: g('challenge'), work: g('work'), quote: g('quote'), quote_by: g('quote_by'), figures: Object.keys(b).filter((k) => k.startsWith('fig:') && (b[k] === true || b[k] === 'true')).map((k) => k.slice(4)).filter((x) => UUID.test(x)).slice(0, 12) }; } }),
  case_send: async (c) => { const r = await act('case_send')(c); await kickEmail().catch(() => undefined); return r; }, case_take_back: act('case_take_back'), case_publish: site(act('case_publish', { call: 'admin_do' })), case_unpublish: site(act('case_unpublish', { call: 'admin_do' })) });
const photoAct = (save: (c: Ctx) => ReturnType<typeof savePagePhoto>) => async (c: Ctx): Promise<ActResult> => { const r = await save(c); return r.ok ? { message: 'Saved.' } : refuse('refused', r.message, r.status ?? 422); };
staff('/staff/my-page', async (c) => {
  const [my, who, s] = await Promise.all([read<MyPage>(c, 'my_page'), read<{ name: string }>(c, 'whoami'), siteData()]);
  return V.myPage(my, who, s.services, my.page?.photo_key ? await staffFileLink(me(c), `/staff/my-page/photo?v=${my.page.photo_key.replace(/^.*\//, '')}`) : null);
}, {
  page_save: site(act('page_save', { params: (c) => { const b = c.body, g = (k: string) => String(b[k] ?? ''); return { handle: g('handle'), name: g('name'), headline: g('headline'), bio: g('bio'), items: Object.keys(b).filter((k) => k.startsWith('svc:') && (b[k] === true || b[k] === 'true')).map((k) => k.slice(4)) }; } })),
  page_publish: site(act('page_publish')), page_domain: site(act('page_domain')), photo: photoAct((c) => savePagePhotoOnce(me(c).id, c.body.file, c.key ?? null)), photo_remove: photoAct((c) => savePagePhoto(me(c).id, null)) });
staff('/staff/reviews', async (c) => V.reviews(await read(c, 'reviews')), { review_ask: act('review_ask'), review_decide: act('review_decide', { call: 'admin_do' }) });
staff('/staff/social', async (c) => {
  const m = c.query.get('month') ?? '';
  return V.social(await read(c, 'social', /^\d{4}-\d{2}(-\d{2})?$/.test(m) ? { month: m } : {}));
}, { social_decide: act('social_decide') });
staff('/staff/tasks', async (c) => { const mine = c.query.get('mine') === '1'; return V.tasks(await read(c, 'tasks', { mine, limit: 200 }), mine); }, { ...todo, task_add: act('task_add', { ints: ['priority'] }) });
staff('/staff/unanswered', async (c) => V.unanswered(await read(c, 'unanswered')));
staff('/staff/visitors', async (c) => {
  const [r, m, map] = await Promise.all([read<Parameters<typeof V.visitors>[0]>(c, 'visitors', { limit: 100 }), read<Parameters<typeof V.visitors>[1]>(c, 'visitors_map'), liveMap.read({ id: me(c).id, role: me(c).role, aal: 'aal2' }).catch(() => null)]);
  return V.visitors(r, m, map ? { site: env.appUrl, data: map } : undefined);
});
