import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Block, ViewDoc } from '@almash/kit/native-app/view';
import * as V from './staff-views.ts';

// One test per staff view builder: the ViewDoc shape from fake data, the website's own words, and the door action names
// the page's Do forms use. Fake data only (example.test, made-up names).
const ID = '00000000-0000-4000-8000-0000000000a1';
const AT = '2026-12-01T15:00:00Z';
const flat = (bs: Block[]): Block[] => bs.flatMap((b) => (b.t === 'card' ? [b, ...flat(b.blocks)] : [b]));
const acts = (d: ViewDoc) => flat(d.blocks).flatMap((b) => (b.t === 'button' && b.act ? [b.act.act] : b.t === 'form' ? [b.submit.act] : []));
const text = (d: ViewDoc) => JSON.stringify(d);
const shape = (d: ViewDoc, path: string) => { assert.equal(typeof d.title, 'string'); assert.ok(d.title.length > 0); assert.equal(d.path?.split('?')[0], path); assert.ok(Array.isArray(d.blocks)); assert.ok(!/\u2014|\u2013/.test(text(d)), 'no long dashes'); };
const lead = { id: ID, created_at: AT, status: 'new', name: 'Sam Example', project_name: 'Moon Test', source: 'form', stage: 'idea', budget_band: '10k', intent_score: 70, intent_level: 'hot', owner_id: null, owner_name: null, mine: null, email: 'sam@example.test', phone: null, reply_due_at: AT };

test('bug words: same as the website', () => {
  const src = readFileSync(new URL('../../features/portal/bugs.tsx', import.meta.url), 'utf8');
  for (const v of [...Object.values(V.BUG_STATUS), ...Object.values(V.BUG_SEV)]) assert.ok(src.includes(`"${v}"`), v);
});
test('door params: names only, ints as numbers, nothing nested', () => {
  assert.deepEqual(V.doorParams({ id: 'x', 'p.bad': 1, quiet_from: '60', note: true, deep: { a: 1 }, Bad: 'y' }, ['quiet_from']), { id: 'x', quiet_from: 60, note: true });
  assert.deepEqual(V.doorParams({ priority: '' }, ['priority']), { priority: null });
});

test('today: each role sees its own work first', () => {
  const wait = { kind: 'message', id: ID, title: 'Moon Test', who: 'Sam Example', waiting_since: AT, waiting_min: 90, owner: null, late: true, url: '/staff/projects/' + ID };
  const hash = '0x' + 'ab'.repeat(32);
  const all = { today: '2026-12-02', counts: { new_leads: 2, pool: 1, my_leads: 0, open_enquiries: 3, live_visitors: 4, alerts: { site: [] } }, waiting: { leads: [], messages: [wait] },
    todos: [{ id: 't1', kind: 'x', title: 'Call back', detail: `Transaction: ${hash}`, priority: 1, url: null, created_at: AT, role: null }], live: { projects_live: 5, milestones_late: 1, unread_alerts: 0, proposals_out: null } };
  const delivery = V.today({ role: 'delivery', ...all });
  shape(delivery, '/staff');
  assert.deepEqual(acts(delivery), ['todo_close', 'todo_snooze']);
  assert.ok(text(delivery).includes('1 milestone is past its date') && text(delivery).includes('/staff/projects/' + ID) && text(delivery).includes('Projects live'));
  assert.ok(!/New leads|"Open pool"|Visitors now|Invoices open/.test(text(delivery)));
  assert.ok(!text(delivery).includes(hash) && text(delivery).includes('0xababab...ababab'), 'a long hash is shortened');
  const due = text(V.today({ role: 'delivery', ...all, late_projects: 2, todos: [{ ...all.todos[0]!, due: '2026-12-01' }] }));
  assert.ok(due.includes('2 projects are late') && !due.includes('milestone') && due.includes('"text":"late"') && due.includes('Add a task'), 'late projects, a late task and the way to add one, as on the site');
  const finance = V.today({ role: 'finance', ...all, waiting: { leads: [], messages: [] }, money: { refunds_waiting: 0, refunds_approved: 0, transfers_to_match: 2, open_invoices: 3, overdue_invoices: 1 } });
  assert.ok(text(finance).includes('2 transfers match no invoice') && text(finance).includes('Invoices open') && !/New leads|Open enquiries|milestone/.test(text(finance)));
  assert.ok(text(V.today({ role: 'sales', ...all })).includes('New leads'));
  const down = text(V.today({ role: 'finance', today: '2026-12-02', counts: null, waiting: null, todos: null, live: null, money: null }));
  assert.ok(down.includes('could not load just now') && down.includes('/staff/accounting'));
});
test('activity', () => { const d = V.activity({ rows: [] }); shape(d, '/staff/activity'); assert.ok(text(d).includes('Nothing has happened yet.')); });
test('academy and a section', () => {
  shape(V.academy({ pass_bps: 8000, gate: false, admin: false, role: 'sales', paths: [{ code: 'p', title: 'Sales path', blurb: '', mine: true, sections: [{ slug: 'intro', title: 'Intro', blurb: '', status: 'open', best_bps: null, lessons: 2, questions: 3 }] }] }), '/staff/academy');
  const s = V.study({ slug: 'intro', title: 'Intro', blurb: '', status: 'open', pass_bps: 8000, lessons: [{ id: 'l1', title: 'One', scenes: [{ caption: 'Hi', image: { src: '/learn/a.png', alt: 'A' } }, { caption: 'Day', visual: { kind: 'flow', heading: 'Day', alt: 'Two steps of the day', steps: [{ icon: 'lock', label: 'Sign in' }, { icon: 'check', label: 'Open Today' }] } }], seen: false }], questions: [{ id: 'q', prompt: 'Two?', options: ['1', '2'] }], last: null }, null, 'https://tokenrocket.ca', 'intro');
  shape(s, '/staff/academy/intro');
  assert.deepEqual(acts(s), ['seen', 'quiz']);
  assert.ok(text(s).includes('https://tokenrocket.ca/learn/a.png'));
  assert.ok(text(V.study(null, 'Locked.', 'https://tokenrocket.ca', 'x')).includes('Locked.'));
});
test('accounting', () => {
  const tb = { title: 'Trial balance', head: ['Account', 'Name', 'Debit', 'Credit'], rows: [['1000', 'Cash', 'CA$1.00', ''], ['', 'Total', 'CA$1.00', 'CA$0.00']] };
  assert.deepEqual(V.tableRows(tb)[1], { id: '1', title: 'Total', detail: 'Debit: CA$1.00', trailing: 'CA$0.00' });
  const d = V.accounting({ d: { view: 'journal', from: '2026-11-01', to: '2026-11-30', currency: 'CAD', accounts: [{ code: '1000', name: 'Cash' }], periods: [], problems: 0 }, error: '', view: 'journal', views: { tb: 'Trial balance', journal: 'Manual entries' }, tables: [tb] });
  shape(d, '/staff/accounting');
  assert.deepEqual(acts(d), ['show', 'file', 'file', 'ledger_entry', 'ledger_entry', 'ledger_period']);
  const dl = flat(d.blocks).filter((b) => b.t === 'button' && b.act?.act === 'file') as Array<Extract<Block, { t: 'button' }>>;
  assert.deepEqual(dl.map((b) => [b.label, b.act?.params?.format, b.act?.params?.kind, b.act?.params?.from]), [['Download CSV', 'csv', 'ledger', '2026-11-01'], ['Download PDF', 'pdf', 'ledger', '2026-11-01']]);
  assert.ok(!acts(V.accounting({ d: null, error: 'No', view: 'tb', views: {}, tables: [] })).includes('file'));
  // closed at 9 p.m. in Toronto: the day there, not the next one
  const shut = V.accounting({ d: { view: 'journal', from: '2026-11-01', to: '2026-11-30', currency: 'CAD', accounts: [], periods: [{ month: '2026-11-01', closed_at: '2026-12-02T02:00:00+00:00', by: 'Ana' }], problems: 0 }, error: '', view: 'journal', views: { journal: 'Manual entries' }, tables: [] });
  assert.match(JSON.stringify(shut), /Closed 2026-12-01, Ana/);
});
test('alerts', () => {
  const d = V.alerts({ rows: [{ id: 'a', code: 'x', tier: 'urgent', title: 'Hot lead', body: null, url: '/staff/leads', created_at: AT, read_at: null }], site: [], unread: 1 }, { prefs: null, emails: null, evening_hour: 17, digest_hour: 8, held: 0, timezone: 'America/Toronto', rules: [] }, [0, 30], (m) => `${m}`);
  shape(d, '/staff/alerts'); assert.equal(d.live, 10);
  assert.deepEqual(acts(d), ['alert_read', 'my_emails_save', 'alert_prefs_save']);
  assert.ok(text(d).includes('The site is healthy.'));
});
test('approvals: admin decides, finance records the hash', () => {
  const row = { id: 'r', project_id: ID, url: '/staff/projects/' + ID, number: 'TR-1', client_name: 'Ex Co', amount_cents: 1000, currency: 'usd', reason: 'r', status: 'waiting', asked_by: 'Ana', mine: false, decided_by: null, created_at: AT, coin: 'USDC', chain: 'base', to_address: '0xabc', tx_hash: null, sent_by: null, sent_at: null };
  assert.deepEqual(acts(V.approvals({ rows: [row] }, 'admin')), ['refund_decide', 'refund_decide']);
  assert.deepEqual(acts(V.approvals({ rows: [row] }, 'finance')), []);
  assert.deepEqual(acts(V.approvals({ rows: [{ ...row, status: 'approved' }] }, 'finance')), ['refund_sent']);
  shape(V.approvals({ rows: [] }, 'sales'), '/staff/approvals');
});
test('bug reports and one report', () => {
  const b = { id: ID, number: 'BUG-1', status: 'new' as const, severity: 'annoying' as const, portal: 'staff', page_path: '/staff', happened: 'It broke', created_at: AT, fixed_in: null, screenshot_count: 1, reporter: { id: 'x', name: 'Ana' } };
  shape(V.bugReports({ reports: [b], counts: { new: 1 } }, 'open'), '/staff/bug-reports');
  const d = V.bugReport(b); shape(d, '/staff/bug-reports/' + ID); assert.ok(text(d).includes('What happened'));
  const withShots = V.bugReport(b, ['https://tokenrocket.ca/staff/bug-reports/shot?id=x&n=0&sig=s']);
  assert.deepEqual(flat(withShots.blocks).filter((x) => x.t === 'image').map((x) => (x as Extract<Block, { t: 'image' }>).fit), ['contain']);
});
test('chat inbox and a thread', () => {
  const d = V.chat([{ id: ID, number: 'C-1', status: 'waiting', name: null, last_body: 'hi', unread: 2, needs_reply: true }], 'open', null);
  shape(d, '/staff/chat'); assert.equal(d.live, 4);
  const t = V.chat([], 'open', { id: ID, number: 'C-1', status: 'waiting', name: 'Vis', email: null, phone: null, page: '/', reason: null, visitor_online: true, visitor_typing: false, messages: [{ id: 1, sender: 'visitor', body: 'hi', staff: null, staff_only: false }] });
  assert.deepEqual(acts(t), ['take', 'close', 'send']);
});
test('enquiries', () => {
  const d = V.enquiries({ rows: [{ id: ID, number: 'E-1', status: 'new', project_name: 'Moon', stage: null, budget_band: null, chain: null, services: [], created_at: AT, lead_id: ID, assignee_name: null, may: true }] });
  shape(d, '/staff/enquiries'); assert.deepEqual(acts(d), ['enquiry_status']);
  assert.deepEqual(acts(V.enquiries({ rows: [{ id: ID, number: 'E-1', status: 'new', project_name: 'Moon', stage: null, budget_band: null, chain: null, services: [], created_at: AT, lead_id: null, assignee_name: null, may: false }] })), []);
  assert.ok(text(V.enquiries({ rows: [] })).includes('No enquiries yet.'));
});
test('guide', () => { const d = V.guide([{ portal: 'staff', title: 'Staff guide', blurb: '', sections: [{ slug: 's', kind: 'how', title: 'Start', blurb: '', html: '<p>Hello there.</p>' }] }]); shape(d, '/staff/guide'); assert.ok(text(d).includes('Hello there.')); });
test('leads and one lead', () => {
  assert.equal(V.leadsTab({ status: 'new' }), 'all');
  const d = V.leads({ rows: [lead], pool: 1 }, 'pool'); shape(d, '/staff/leads'); assert.deepEqual(acts(d), ['lead_claim']);
  assert.deepEqual(acts(V.leads({ rows: [{ ...lead, status: 'lost' }], pool: 1 }, 'all', 'sales')), [], 'Sales does not claim a closed lead');
  // the order is the database's (db/tests/99_zzz_staff_tools.sql)
  assert.deepEqual(acts(V.leads({ rows: [lead], pool: 1 }, 'all', 'finance')), [], 'Finance does not claim a lead');
  const l = V.lead({ ...lead, telegram: null, form: 'enquiry', chain: null, services: [], claimed_at: null, first_reply_at: null, next_step: null, country: null, message: 'Hi', timeline: null, launch_date: null, links: null, heard_from: null, referrer: null, utm: {}, outcome_reason: null, enquiries: [], notes: [], visits: [] });
  shape(l, '/staff/leads/' + ID); assert.deepEqual(acts(l), ['lead_claim', 'lead_email', 'lead_status', 'lead_note']);
  const open = V.lead({ ...lead, mine: true, enquiries: [{ id: ID, number: 'E-1', status: 'new', created_at: AT }], notes: [], visits: [] } as unknown as V.Lead, 'sales');
  assert.equal(acts(open).filter((x) => x === 'enquiry_answer').length, 2, 'an open enquiry can be asked for more or declined');
  assert.ok(!acts(V.lead({ ...lead, mine: false, enquiries: [{ id: ID, number: 'E-1', status: 'new', created_at: AT }], notes: [], visits: [] } as unknown as V.Lead, 'sales')).includes('enquiry_answer'), 'not on the lead of a colleague');
  assert.ok(acts(V.lead({ ...lead, mine: true, source: 'unfinished_form', enquiries: [], notes: [], visits: [] } as unknown as V.Lead, 'sales')).includes('lead_finish_link'));
  const q = V.leadsQuiet({ days: 4, rows: [{ id: ID, name: 'Ann', project_name: 'Moon', email: 'a@example.test', last_contact_at: AT, owner: 'Sam' }] }, 'sales'); shape(q, '/staff/leads'); assert.deepEqual(acts(q), ['leads_follow_up']);
  assert.ok(text(q).includes('desk mailbox') && !text(q).includes('"value":true'), 'nobody is ticked before a person looked in the mailbox');
  const side = V.leadsAside([{ id: ID, from: 'a***@example.test', subject: 'Partner news', body: 'Do you launch?', at: AT, why: 'pitch', status: 'system' }, { id: ID, from: 'b***@example.test', subject: 'Statement', body: '', at: AT, why: 'bank', status: 'system' }] as never, 'sales');
  shape(side, '/staff/leads'); assert.deepEqual(acts(side), ['mail_customer'], 'the bank is no customer'); assert.ok(text(side).includes('From the bank'));
  assert.ok(!text(V.leads({ rows: [], pool: 0 }, 'pool', 'delivery')).includes('Set aside'));
  assert.deepEqual(V.quietIds({ [`lead:${ID}`]: true, 'lead:b': false, other: true }), { ids: ID }, 'only the ticked leads are sent');
  assert.ok(!text(V.leads({ rows: [], pool: 0 }, 'pool', 'delivery')).includes('Gone quiet'));
  assert.ok(!text(V.lead({ ...lead, mine: false, enquiries: [], notes: [], visits: [] } as unknown as V.Lead, 'sales')).includes('Send email'), 'Sales writes to a lead they hold');
  const pool = { ...lead, mine: false, owner_id: null, enquiries: [], notes: [], visits: [] } as unknown as V.Lead, inbox = (role: string) => JSON.stringify(V.lead(pool, role)).includes('/staff/inbox?c=lead:');
  assert.deepEqual(['admin', 'sales', 'delivery', 'finance'].map(inbox), [true, true, false, false], 'only who may open the conversation of a lead gets the link');
  shape(V.leadOrigins({ rows: [] }, { rows: [{ key: 'a@example.test', ids: [ID, 'b'], names: ['A', 'B'] }] }), '/staff/leads/origins');
});
test('live, money', () => {
  const l = V.live({ visitors: [], leads_today: null, unanswered: null, proposals_out: null, projects_live: 1, milestones_late: 0, invoices_overdue: null, urgent_todos: 0, unread_alerts: 0 });
  shape(l, '/staff/live'); assert.equal(l.live, 10); assert.ok(!text(l).includes('Visitors on the site'));
  shape(V.moneyDesk({ aging: [], received: [], refunds_waiting: 0, refunds_approved: 0, transfers_to_match: 0, open_invoices: 0, overdue_invoices: 0, last_close: null }), '/staff/money');
});
test('notifications: switches become the comma lists the website sends', () => {
  const d = V.notifications({ topics: [{ topic: 'leads', label: 'Leads', locked: false, email: true, push: false }, { topic: 'digest', label: 'Daily digest', locked: true, email: true, push: true }], quiet_from: null, quiet_to: 7, frequency: 'daily' });
  shape(d, '/staff/notifications'); assert.deepEqual(acts(d), ['notify_prefs_set']);
  assert.deepEqual(V.notifyParams({ 'email:leads': true, 'push:leads': false, 'email:other': true, frequency: 'daily', quiet_from: '', quiet_to: '7' }), { email_topics: 'leads,other', push_topics: '', frequency: 'daily', quiet_from: null, quiet_to: 7 });
});
test('payments', () => {
  const d = V.payments({ rows: [], open: [], extras: [{ id: 'q', invoice: 'TR-1-1', url: '/staff/projects/' + ID, client_name: 'Ada', chain: 'base', amount: '5 USDC', cents: 500, currency: 'usd', can_return: true, invoices: [{ id: ID, number: 'TR-1-2' }] }], unmatched: [{ id: 't', chain: 'base', asset_code: 'usdc', amount: '10', tx_hash: '0xhash', to_address: '0x1', from_address: null, status: 'confirmed', at: AT }], watching: [], wallets: [], totals: null });
  shape(d, '/staff/payments'); assert.deepEqual(acts(d), ['file', 'crypto_transfer_link', 'crypto_transfer_ignore', 'crypto_extra_settle', 'crypto_extra_settle']);
  assert.ok(text(d).includes('Download payments (CSV)'));
});
test('projects and one project', () => {
  const d = V.projects({ rows: [], counts: null }, { status: 'now', q: '', mine: false }); shape(d, '/staff/projects'); assert.equal(d.search, true);
  const p: V.Project = { id: ID, number: 'TR-1', status: 'live', project_name: 'Moon', currency: 'usd', created_at: AT, client_name: 'Ex', sales_name: null, delivery_name: null, delivery_id: null, total_cents: 100, paid_cents: 0, open_cents: 100, overdue: false, signed_at: null, starts_on: null, delivered_at: null, cancel_reason: null, lead_id: ID, enquiry_id: ID, client_id: ID,
    client: { name: 'Ex', company: null, country: null, email: 'ex@example.test', phone: null, activated: false, last_sign_in_at: null, second_name: null, second_email: null },
    milestones: [], invoices: [{ id: 'i', number: 'INV-1', kind: 'deposit', label: 'Deposit', status: 'open', total_cents: 100, paid_cents: 0, due_on: '2026-12-10', chase_count: 0 }], payments: [], quotes: [], assets: [{ code: 'usdc_base', symbol: 'USDC', chain: 'base' }], refunds: [], changes: [], messages: [], documents: [], history: [], notices: [], staff: [], refund_limit_cents: 0, cancel_refund_pct: 50 };
  shape(V.project(p, 'delivery'), '/staff/projects/' + ID);
  const checked = V.project({ ...p, data_checks: [{ key: 'project_agreement', severity: 'blocking', message: 'The agreement is not signed.', fix: 'Ask the client to sign.' }, { key: 'client_company', severity: 'warning', message: 'No company name.', fix: 'Ask for it.' }] }, 'admin');
  assert.ok(text(checked).includes('Fix before going on')); assert.ok(acts(checked).includes('data_check_answer')); assert.ok(acts(checked).includes('data_check_remind'));
  const dc = V.dataChecks({ projects: [], clients: [] }); shape(dc, '/staff/data-checks'); assert.ok(text(dc).includes('Every project under way checks out.'));
  assert.deepEqual(acts(V.project(p, 'delivery')), ['project_status', 'milestone_save', 'file', 'change_quote', 'project_message']);
  assert.deepEqual(acts(V.project(p, 'finance')), ['file', 'invoice_record_payment', 'invoice_void', 'invoice_other', 'project_message']);
  const withDoc = V.project({ ...p, documents: [{ id: 'd', kind: 'signed_sow', created_at: AT, sha256: 'abcdef0123456789' }] } as V.Project, 'sales');
  const files = flat(withDoc.blocks).filter((b) => b.t === 'button' && b.act?.act === 'file') as Array<Extract<Block, { t: 'button' }>>;
  assert.deepEqual(files.map((b) => b.act?.params), [{ kind: 'invoice', id: 'i', name: 'INV-1' }, { kind: 'document', id: 'd', name: 'Signed statement of work (certified copy)' }]);
  assert.ok(acts(V.project(p, 'admin')).includes('project_assign'));
  // a button is there only when pressing it can work
  const change = { id: 'c', asked_by: 'client', body: 'More', status: 'asked', amount_cents: null, weeks: null, answer: null, created_at: AT }, ms = { id: 'm', title: 'Plan', due_on: null, status: 'open', needs_approval: false, note: null, client_note: null, sent_at: null, done_at: null };
  const at = (o: object, role: string) => acts(V.project({ ...p, ...o } as unknown as V.Project, role));
  assert.ok(at({ changes: [change] }, 'sales').includes('change_quote')); assert.ok(!at({ changes: [change], status: 'closed' }, 'sales').includes('change_quote'));
  assert.ok(!at({ milestones: [ms] }, 'delivery').includes('project_status')); assert.ok(!at({ status: 'delivered' }, 'finance').includes('project_status'));
  assert.ok(at({ status: 'delivered', invoices: [] }, 'finance').includes('project_status'));
});
test('collecting, a signature on paper, discount codes and leads offered in turn (0164)', () => {
  const inv = { id: 'i', number: 'INV-1', kind: 'deposit', label: 'Deposit', status: 'open', total_cents: 100, paid_cents: 0, due_on: '2026-12-10', chase_count: 0 };
  const p = { id: ID, number: 'TR-1', status: 'accepted', project_name: 'Moon', currency: 'usd', client_id: ID, proposal_id: ID, may_collect: true, stops: {}, signed_at: null, client: { name: 'Ex' }, milestones: [], invoices: [inv], payments: [], quotes: [], assets: [], refunds: [], changes: [], messages: [], documents: [], history: [], notices: [], staff: [] } as unknown as V.Project;
  assert.ok(!acts(V.project(p, 'sales')).includes('invoice_link'), 'the deposit waits for the signature');
  assert.ok(acts(V.project(p, 'admin')).includes('sow_signed_outside') && !acts(V.project(p, 'sales')).includes('sow_signed_outside'));
  const signed = { ...p, signed_at: AT, signed_outside: { on: '2027-01-02', why: 'On paper', by: 'Sam' } } as V.Project, mine = V.project(signed, 'sales');
  for (const x of ['invoice_link', 'invoice_remind', 'invoice_stop']) assert.ok(acts(mine).includes(x), x);
  assert.ok(!acts(mine).includes('invoice_record_payment'), 'Sales records no money'); assert.ok(text(mine).includes('January 2, 2027, another way (marked by Sam): On paper'));
  assert.ok(!acts(V.project({ ...signed, may_collect: false }, 'sales')).includes('invoice_remind'));
  const stopped = { ...signed, stops: { i: { kind: 'disputed', why: 'Wrong amount', at: AT, by: 'Sam' } } };
  assert.ok(text(V.project(stopped, 'sales')).includes('The client disputes this invoice.') && !acts(V.project(stopped, 'sales')).includes('invoice_remind') && !acts(V.project(stopped, 'sales')).includes('invoice_stop') && acts(V.project(stopped, 'finance')).includes('invoice_stop'));
  const none = { rows: [], waiting: 0, prize: { on: false, prize: null, percent: 0, usd_cents: 0, cad_cents: 0 } }; shape(V.discountCodes(none, 'sales'), '/staff/discount-codes');
  assert.deepEqual([acts(V.discountCodes(none, 'sales')), acts(V.discountCodes(none, 'admin'))], [[], ['discount_code_make']]);
  const row = { id: ID, created_at: AT, status: 'new', name: 'Ex', project_name: 'Moon', source: 'website', stage: null, budget_band: null, intent_score: 1, intent_level: 'warm', owner_id: null, owner_name: null, mine: null, email: 'e***', phone: null, reply_due_at: AT, offer: { name: 'Sam', mine: false, until: AT } };
  const l = V.leads({ rows: [row], pool: 1, waves: { minutes: 10, people: [{ id: ID, name: 'Sam', me: true, away_until: null }, { id: 'b', name: 'Pat', me: false, away_until: '2027-01-05' }] } }, 'pool', 'admin');
  shape(l, '/staff/leads'); assert.ok(text(l).includes('Offered to Sam until') && text(l).includes('Pat is away until the end of January 5, 2027')); assert.equal(acts(l).filter((x) => x === 'lead_away').length, 2);
  assert.ok(!acts(V.leads({ rows: [row], pool: 1 }, 'pool')).includes('lead_away'), 'nothing about it while it is off');
});
test('documents to sign: the list opens each one; a live one offers a reminder and a withdrawal, a signed one its PDF', () => {
  const signer = { id: 'g1', n: 0, name: 'Robin Example', email: 'robin@example.test', party: 'other', party_id: null, signed_at: null, opened_at: null, link_until: null, ended: false, can_remind: true };
  const d = { id: ID, number: 'DOC-1001', title: 'Partner terms', state: 'sent', by: 'Pat', sent_at: AT, any_signed: false, withdrawn_why: null, signers: [signer] } as unknown as Parameters<typeof V.docToSign>[0];
  const l = V.toSign([d]); shape(l, '/staff/to-sign'); assert.ok(JSON.stringify(l).includes(`/staff/to-sign/${ID}`) && text(l).includes('Robin Example'));
  shape(V.docToSign(d), `/staff/to-sign/${ID}`); assert.deepEqual(acts(V.docToSign(d)), ['remind', 'withdraw']);
  assert.ok(JSON.stringify(V.docToSign({ ...d, any_signed: true })).includes('"required":true'));
  assert.deepEqual(acts(V.docToSign({ ...d, state: 'signed' })), ['file']); assert.deepEqual(acts(V.docToSign({ ...d, state: 'draft' })), []);
});
test('proposal editor', () => {
  const e: V.Editor = { enquiry: { id: ID, may: true, number: 'E-1', status: 'new', project_name: 'Moon', services: [], budget_band: null, chain: null, timeline: null, lead_id: ID, assignee_name: null }, client: { name: 'Ex', email: 'ex@example.test', country: null }, proposals: [], prices: [], defaults: { deposit_pct: 50, canadian: false, tax_bp_ca: 1300, valid_days: 14 } };
  const d = V.proposal(e, ID); shape(d, '/staff/proposals/' + ID); assert.deepEqual(acts(d), ['save']);
  // one line and one milestone stand open; the app opens the next with a press, and every field of a row is in it
  const f = flat(d.blocks).find((b) => b.t === 'form' && b.id === 'proposal');
  assert.ok(f?.t === 'form' && f.repeat?.[0] && f.repeat[1]);
  assert.deepEqual([f.repeat[0].open, f.repeat[0].rows.length, f.repeat[0].rows[1]], [1, 8, ['line_name_1', 'line_amount_1', 'line_qty_1']]);
  assert.deepEqual([f.repeat[1].open, f.repeat[1].rows[5]], [1, ['ms_title_5', 'ms_week_5']]);
  const prop: V.Prop = { id: ID, status: 'sent', version: 2, currency: 'usd', canadian: false, summary: 'S', weeks: 4, deposit_pct: 50, subtotal_cents: 1000, tax_cents: 0, total_cents: 1000, sent_at: null, expires_at: null, accepted_at: null, created_by_name: null, project_id: null, quiet: true, email_id: ID,
    lines: [{ price_item_id: 'old', name: 'Old pack', detail: null, qty: 1, unit_cents: 1000, amount_cents: 1000 }], milestones: [] };
  const s = V.proposal({ ...e, proposals: [prop] }, ID); assert.deepEqual(acts(s), ['notice_email', 'proposal_withdraw', 'update', 'proposal_code']);
  // what is missing names its field's form, the preview has its own screen, and only an Admin marks it as signed another way (0164)
  assert.ok(JSON.stringify(d).includes('What is still missing') && JSON.stringify(d).includes('"to":"#write"') && d.blocks.some((b) => b.id === 'write'));
  assert.ok(JSON.stringify(s).includes(`/staff/proposals/${ID}/preview`) && acts(V.proposal({ ...e, proposals: [prop] }, ID, 'admin')).includes('sow_signed_outside') && !acts(V.proposal({ ...e, proposals: [prop] }, ID, 'sales')).includes('sow_signed_outside'));
  const coded = V.proposal({ ...e, proposals: [{ ...prop, discount_cents: 100, discount_code: 'LAUNCH10', subtotal_cents: 900, total_cents: 900 }] }, ID); assert.ok(text(coded).includes('USD 10.00 minus USD 1.00 with the code LAUNCH10') && text(coded).includes('The code LAUNCH10 takes USD 1.00 off.'));
  const no = { ...e, enquiry: { ...e.enquiry, may: false } }, r = V.proposal({ ...no, proposals: [prop] }, ID); shape(r, '/staff/proposals/' + ID); assert.deepEqual(acts(r), []); assert.ok(JSON.stringify(r).includes('Old pack'));
  assert.deepEqual(acts(V.proposal(no, ID)), []);
  assert.ok(JSON.stringify(s).includes('Old pack (no longer in the list)') && JSON.stringify(s).includes('Tell the client by email') && JSON.stringify(s).includes('not emailed'));
  assert.equal(V.proposalParams(ID, { tell: false, message: 'Hi' }).tell, false); assert.equal('tell' in V.proposalParams(ID, {}), false);
  assert.deepEqual(V.proposalParams(ID, { summary: 'S', line_name_0: 'Audit', line_amount_0: '100', ms_title_0: 'Kickoff', canadian: true, currency: 'usd' }),
    { enquiry_id: ID, summary: 'S', weeks: '', deposit_pct: '', canadian: true, currency: 'usd', lines: [{ item_id: '', name: 'Audit', amount: '100', qty: '1', detail: '' }], milestones: [{ title: 'Kickoff', week: '0' }] });
});
test('referrals, reports, reviews, social', () => {
  const r = V.referrals({ money: true, default_client_bp: 500, partners: [{ id: 'p', code: 'ABC', kind: 'partner', name: 'Pat', email: null, reward_bp: 500, active: true, sent: 1, won: 0, owed_cents: 0, paid_cents: 0 }], ready: [], rewards: [] }, 'admin');
  shape(r, '/staff/referrals'); assert.deepEqual(acts(r), ['referral_partner_add', 'referral_partner_set']);
  const f = V.referrals({ money: true, default_client_bp: 0, partners: [], ready: [], rewards: [] }, 'finance'); shape(f, '/staff/referrals'); assert.deepEqual(acts(f), []);
  shape(V.reports({ weeks: [], sources: [], money: [] }), '/staff/reports');
  const rv = V.reviews({ admin: true, average: null, counts: {}, rows: [{ id: 'x', project: 'Moon', number: 'TR-1', client: 'Ex', status: 'received', rating: 5, body: 'Great', show_name: false, asked_at: AT, received_at: AT }], ready: [] });
  assert.deepEqual(acts(rv), ['review_decide', 'review_decide']);
  const s = V.social({ month: '2026-12-01', months: ['2026-12-01'], counts: { draft: 1 }, formats: { photo: 1 }, rows: [{ id: 's', channel: 'x', day: '2026-12-02', time: '10:00', pillar: 'T', format: 'photo', caption: 'Body of the post.', path: null, status: 'draft', by: null, posted_url: null }] });
  shape(s, '/staff/social'); assert.deepEqual(acts(s), ['social_decide', 'social_decide', 'social_decide', 'social_decide']);
  assert.equal(s.pull?.[0]?.to, '/staff/social?month=2026-11-01');
});
test('results reports and case studies', () => {
  const desk = V.clientReports({ remind_days: 8, rows: [{ project_id: ID, number: 'TR-1', project: 'Moon', status: 'live', lead: null, last_week: null, last_at: null, draft: false, due: true }] });
  shape(desk, '/staff/client-reports'); assert.ok(JSON.stringify(desk).includes(`/staff/projects/${ID}/reports`));
  const rep = (status: string, week_start: string) => ({ id: week_start, week_start, status, summary: 'S', next_steps: 'N', published_at: AT, figures: [{ id: 'f1', label: 'Members', value: '10', unit: 'members', source_url: null, source_note: 'Counted' }], corrections: [] });
  const base = { project: { id: ID, number: 'TR-1', project_name: 'Moon', status: 'live', lead: 'Sam' }, may_write: true, this_week: '2026-12-21' };
  const d = V.projectReports({ ...base, reports: [rep('draft', '2026-12-14'), rep('published', '2026-12-07')] }); shape(d, `/staff/projects/${ID}/reports`);
  assert.deepEqual(acts(d), ['report_save', 'report_publish', 'report_discard', 'report_save', 'report_save']);
  assert.deepEqual(acts(V.projectReports({ ...base, may_write: false, reports: [rep('published', '2026-12-07')] })), []);
  shape(V.caseStudies({ admin: true, rows: [], ready: [{ project_id: ID, number: 'TR-1', project: 'Moon', delivered_at: AT, figures: 2 }] }), '/staff/case-studies');
  const c = { id: ID, admin: true, status: 'approved', slug: null, title: 'A community first', challenge: 'c', work: 'w', quote: '', quote_by: '', show_name: false, public_name: '', client_note: null, number: 'TR-1', project: 'Moon', project_id: ID, approved_at: AT, sent_at: AT, results: [], figures: [{ id: 'f1', label: 'Members', value: '10', unit: 'members', week_start: '2026-12-07' }] };
  const cd = V.caseStudy(c); shape(cd, `/staff/case-studies/${ID}`); assert.ok(acts(cd).includes('case_publish') && acts(cd).includes('case_save'));
  assert.ok(!acts(V.caseStudy({ ...c, admin: false })).includes('case_publish'));
  assert.deepEqual(acts(V.caseStudy({ ...c, status: 'sent' })), ['case_take_back']);
});
test('my page: the text first, then the photo, the switch and the granted domain', () => {
  const none = { on: true, item_limit: 10, own_domain: false, badge: true, domain_target: '', page: null }, svc = [{ slug: 'community-growth', title: 'Community Growth' }];
  const d = V.myPage(none, { name: 'Jordan Lee' }, svc, null); shape(d, '/staff/my-page');
  assert.deepEqual(acts(d), ['page_save']); assert.ok(text(d).includes('jordan-lee'));
  const page = { handle: 'jordan-lee', name: 'Jordan Lee', headline: null, bio: null, photo_key: 'pages/x/y.jpg', items: ['community-growth'], status: 'live' as const, live: true, taken_down: false, taken_down_reason: null, domain: { name: 'jordan.example', token: 'abc', verified: false, checked_at: null, live: false } };
  assert.deepEqual(acts(V.myPage({ ...none, page }, { name: 'x' }, svc, 'https://example.test/p')), ['page_publish', 'page_save', 'photo', 'photo_remove']);
  const own = V.myPage({ ...none, own_domain: true, domain_target: 'pages.example.test', page }, { name: 'x' }, svc, null); assert.ok(acts(own).includes('page_domain') && text(own).includes('_page-verify.jordan.example'));
  assert.ok(!acts(V.myPage({ ...none, page: { ...page, live: false, status: 'draft', taken_down: true, taken_down_reason: 'Old' } }, { name: 'x' }, svc, null)).includes('page_publish'));
});
test('tasks, unanswered, visitors', () => {
  const t = V.tasks({ open: [], done: [], staff: [] }, false); shape(t, '/staff/tasks'); assert.deepEqual(acts(t), ['task_add']);
  const u = V.unanswered({ leads: [], messages: [], target_min: 60, message_target_min: 240 }); shape(u, '/staff/unanswered'); assert.equal(u.live, 10);
  const v = V.visitors({ rows: [] }, { rows: [{ country: 'CA', live: 1, day: 3, hot: 0 }, { country: 'ZZ', live: 0, day: 1, hot: 0 }], unknown: 2 }); shape(v, '/staff/visitors'); assert.ok(text(v).includes('Canada'));
  const w = V.visitors({ rows: [] }, { rows: [], unknown: 0 }, { site: 'https://example.test', data: { pins: [] } }); shape(w, '/staff/visitors'); assert.ok(JSON.stringify(w).includes('"live":{"site":"https://example.test"'));
  const map = flat(v.blocks).find((b) => b.t === 'map') as Extract<Block, { t: 'map' }>;
  assert.equal(map.w, 720); assert.equal(map.h, 360); assert.equal(map.dots.length, 1);
  // the website's geometry: Canada (56, -106) at x = (-106 + 180) / 360 * 720, y = (90 - 56) / 180 * 360
  assert.deepEqual([map.dots[0]!.code, map.dots[0]!.x, map.dots[0]!.y, map.dots[0]!.live], ['CA', 148, 68, 1]);
  assert.ok(text(v).includes('Listed above but not drawn: ZZ.') && map.caption?.includes('2 visits came without a country.'));
  assert.ok(text(V.visitors({ rows: [] }, { rows: [], unknown: 0 })).includes('No visits with a known country in the last 24 hours.'));
});
test('one payment: the three ways to correct it, and what was corrected', () => {
  const open = [{ id: ID, number: 'TR-1-2', label: 'Extra', url: '/staff/projects/' + ID, client_name: 'Ada', total_cents: 500, paid_cents: 0, currency: 'usd', due_on: '2026-12-10', overdue: false, chase_count: 0, takes: true }];
  const y = { id: 'y', created_at: AT, reference: 'TR-1-1', kind: 'manual', amount_cents: 500, refunded_cents: 0, currency: 'usd', asset_code: 'usdc-base', chain: 'base', coin_amount: null, tx_hash: '0xhash', project_id: ID, url: '/staff/projects/' + ID, client_name: 'Ada', note: null, recorded_by: 'Fin' };
  const p = { rows: [y], open, extras: [], unmatched: [], watching: [], wallets: [], totals: null } as unknown as V.Pay;
  const d = V.payments(p, 'y'); shape(d, '/staff/payments'); assert.deepEqual(acts(d), ['file', 'payment_fix', 'payment_fix', 'payment_fix']);
  assert.deepEqual(acts(V.payments(p)), ['file'], 'the list alone has no form');
  assert.deepEqual(acts(V.payments({ ...p, open: [{ ...open[0]!, currency: 'cad' }] }, 'y')), ['file', 'payment_fix'], 'another currency is no target');
  assert.deepEqual(acts(V.payments({ ...p, rows: [{ ...y, kind: 'crypto' }] }, 'y')), ['file', 'payment_fix'], 'seen on the network: move only');
  const v = V.payments({ ...p, rows: [{ ...y, kind: 'void', mark: { was: 'manual', by: 'Fin', at: AT, why: 'Wrong invoice', became: [{ invoice: 'TR-1-2', amount_cents: 500 }], tell: 'n' } }] }, 'y');
  assert.deepEqual(acts(v), ['file', 'notice_email']); assert.ok(text(v).includes('Wrong invoice'));
});
test('invoices without a project: write one, and one with its credit, void, refund and email', () => {
  const row = { id: ID, number: 'INV-1001', label: 'Two talks', currency: 'cad', total_cents: 11300, paid_cents: 0, status: 'open', due_on: '2026-12-10', issued_at: AT, chase_count: 1, overdue: true };
  const d = V.invoices({ tax_bp_ca: 1300, due_days: 14, rows: [{ ...row, client_name: 'Ina', company: null }], one: null }, 'https://site.example.test'); shape(d, '/staff/invoices'); assert.deepEqual(acts(d), ['invoice_direct']);
  const one = { ...row, subtotal_cents: 10000, tax_cents: 1300, tax_bp: 1300, void_reason: null, pay_token: 'k'.repeat(64), takes: true, by: 'Fin', refund_limit_cents: 0, client: { name: 'Ina', email: 'ina@example.test', company: null, country: 'CA' }, lines: [{ label: 'Talk one', cents: 10000 }], payments: [], assets: [{ code: 'usdc-base', symbol: 'USDC', chain: 'base' }], notices: [{ id: 'n', code: 'invoice_ready', at: AT, quiet: true, can_email: true }] };
  const o = V.invoices({ tax_bp_ca: 1300, due_days: 14, rows: [], one }, 'https://site.example.test'); shape(o, '/staff/invoices');
  assert.deepEqual(acts(o), ['file', 'invoice_remind', 'invoice_stop', 'invoice_record_payment', 'invoice_credit', 'invoice_void', 'notice_email', 'invoice_direct']); assert.ok(text(o).includes('Talk one'));
  const paid = { ...one, status: 'paid', takes: false, paid_cents: 11300, notices: [], payments: [{ id: 'y', created_at: AT, reference: 'INV-1001', kind: 'manual', amount_cents: 11300, refunded_cents: 0, currency: 'cad', recorded_by: 'Fin', asset_code: 'usdc-base', chain: 'base', coin_amount: null, tx_hash: '0xhash' }] };
  assert.deepEqual(acts(V.invoices({ tax_bp_ca: 1300, due_days: 14, rows: [], one: paid }, 'https://site.example.test')), ['file', 'refund_ask', 'invoice_direct']);
});
test('expenses: a person sees their own and adds one; Finance says yes, pays back and keeps the repeated ones', () => {
  const e = { id: ID, spent_on: '2026-12-10', supplier: 'Node host', what: 'Servers', account: '6100', kind: 'Hosting', currency: 'cad', amount_cents: 11300, tax_cents: 1300, project: null, project_id: null, payer: 'Dee', mine: true, paid_from: null, status: 'waiting', added_by: 'Dee', decided_by: null, why: null, paid_back_on: null, paid_back_note: null, repeated: false, receipt: 'pdf', can_decide: false, can_pay_back: false, can_void: true };
  const base = { all: false, rows: [e], owed: [], waiting: 1, month: {}, kinds: [{ code: '6100', name: 'Hosting' }], projects: [], people: [], repeats: [] };
  const own = V.expenses(base, ID); shape(own, '/staff/expenses'); assert.deepEqual(acts(own), ['file', 'expense_void', 'expense_add']);
  const all = V.expenses({ ...base, all: true, rows: [{ ...e, mine: false, can_decide: true }], repeats: [{ id: 'r', supplier: 'Mail', what: 'Plan', kind: 'Hosting', currency: 'usd', amount_cents: 2000, day: 3, paid_from: 'bank', project: null }] }, ID); shape(all, '/staff/expenses');
  assert.deepEqual(acts(all), ['file', 'expense_decide', 'expense_decide', 'expense_add', 'expense_recurring_stop', 'expense_recurring_add']);
  assert.deepEqual(acts(V.expenses({ ...base, all: true, rows: [{ ...e, mine: false, status: 'ok', receipt: null, can_pay_back: true }] }, ID)), ['expense_receipt_add', 'expense_paid_back', 'expense_void', 'expense_add', 'expense_recurring_add']);
});
test('reports: money made and cost are there for Finance only, with the CSV of the same months', () => {
  const s = { currency: 'cad', received_cents: 11300, refunded_cents: 0, tax_cents: 1300, made_cents: 10000, cost_cents: 2500, left_cents: 7500 }, p = { ...s, project_id: ID, number: 'TR-1', name: 'Launch' };
  const r = { weeks: [], sources: [], money: [] }, d = V.reports(r, { from: '2026-11', to: '2026-12', rows: [{ ...p, month: '2026-12' }], projects: [p], months: [{ ...s, month: '2026-12' }], totals: [s] });
  shape(d, '/staff/reports'); assert.deepEqual(acts(d), ['project_money', 'file']); assert.ok(text(d).includes('December 2026')); assert.deepEqual(acts(V.reports(r, null)), []);
});
