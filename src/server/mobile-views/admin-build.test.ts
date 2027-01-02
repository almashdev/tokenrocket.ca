import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from './admin-build.ts';
import * as H from './admin-build-health.ts';
import * as L from './admin-build-learn.ts';
import type { Block, ViewDoc } from '@almash/kit/native-app/view';

const forms = (d: ViewDoc): Block[] => d.blocks.flatMap((b) => (b.t === 'card' ? b.blocks : [b])).filter((b) => b.t === 'form');
const acts = (d: ViewDoc): string[] => d.blocks.flatMap((b) => (b.t === 'card' ? b.blocks : [b])).flatMap((b) => (b.t === 'form' ? [b.submit.act] : b.t === 'button' && b.act ? [b.act.act] : []));
const noDash = (d: ViewDoc) => assert.ok(!JSON.stringify(d).match(new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`)), 'no long dashes');

test('clients: a card per client, close act with confirm, empty state', () => {
  const rows: B.Client[] = [{ id: 'c1', name: 'Ada', email: 'ada@example.test', company: 'Acme', created_at: '2026-01-01T00:00:00Z', activated_at: '2026-01-02T00:00:00Z', last_sign_in_at: null, delete_asked_at: '2026-02-01T00:00:00Z', closed_at: null, terms_version: 'v2', terms_accepted_at: null, terms_current: true, projects: 2 }];
  const l = B.clientsDoc(rows, null);
  assert.deepEqual(acts(l), ['view_as']); assert.ok(JSON.stringify(l).includes('/admin/clients?history=c1'), 'opens the client');
  const d = B.clientsDoc(rows, null, 'c1');
  assert.deepEqual(acts(d), ['view_as', 'client_close', 'client_email']);
  const btn = (d.blocks[1] as Extract<Block, { t: 'card' }>).blocks.find((b) => b.t === 'button' && b.act?.act === 'client_close') as Extract<Block, { t: 'button' }>;
  assert.ok(JSON.stringify(d).includes('/staff/inbox?person=c1'), 'the history of the client');
  assert.equal(btn.act?.params?.id, 'c1'); assert.ok(btn.act?.confirm);
  const e = B.clientsDoc([], null).blocks[0] as Extract<Block, { t: 'list' }>;
  assert.equal(e.empty, 'No client accounts yet.'); noDash(d);
});
test('wallets: warning first, same door names as the website', () => {
  const d = B.walletsDoc({ assets: [{ code: 'btc', chain: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', contract: null, stable: null, confirmations: 3, enabled: true, offered: true }], wallets: [{ id: 'w1', chain: 'bitcoin', label: null, address: 'bc1qexample', xpub: null, next_index: 0, active: true, created_at: '2026-01-01T00:00:00Z', created_by: null, retired_at: null }], settings: {} });
  assert.equal(d.blocks[0]!.t, 'note');
  assert.deepEqual([...new Set(acts(d))].sort(), ['asset_save', 'wallet_retire', 'wallet_save']); noDash(d);
});
test('alerts: params match the website form (switch is on, roles are one list)', () => {
  assert.deepEqual(B.alertParams({ rule: 'r', enabled: true, tier: 'urgent', who_admin: true, who_sales: true, who_finance: false }), { rule: 'r', enabled: 'on', tier: 'urgent', who: 'admin,sales' });
  assert.equal(B.alertParams({ rule: 'r', enabled: false, tier: 'normal' }).enabled, undefined);
  assert.deepEqual(B.alertParams({ rule: 'r', fixed: true, tier_fixed: 'urgent', who_admin: true }), { rule: 'r', enabled: 'on', tier: 'urgent', who: 'admin' });
});
test('personal pages: take down asks a reason, the full page is given or ended, never sold', () => {
  const x = { subject: 's1', handle: 'jordan-lee', name: 'Jordan Lee', staff: 'Jordan', live: true, taken_down: false, reason: null, domain: null, domain_live: false, full: false, until: null, leads: 2, updated_at: '2026-12-24T00:00:00Z' };
  const d = B.pagesDoc({ rows: [x, { ...x, handle: 'max', live: false, taken_down: true, reason: 'An old photo.', full: true }] }, null);
  assert.deepEqual(acts(d), ['page_takedown', 'plan_grant', 'page_takedown', 'plan_grant_end']);
  assert.ok(!/paid|upgrade|price/i.test(JSON.stringify(d))); noDash(d);
  assert.equal(B.pagesDoc({ rows: [x] }, 'nobody').blocks.length, 2);
});
test('marketing email: the switch and each holiday save through one door name; a missing address is said first (REQ-045)', () => {
  const row = { code: 'new_year', name: "New Year's Day", greeting: 'Happy New Year', message: 'Thank you for being part of our year.', solemn: false, enabled: true, next_on: '2027-01-01', last: null };
  const d = B.greetingsDoc({ settings: { enabled: false, discount_bps: 500, max_discount_cents: 5000, valid_days: 14, points: 100 }, rows: [row], blocked: 'address' }, null);
  assert.equal(d.blocks[0]!.t, 'note'); assert.deepEqual(acts(d), ['greeting_save', 'greeting_save']);
  assert.ok(!/points|% off/.test(JSON.stringify(d)), 'words only'); noDash(d);
});
test('marketing email: write, test, schedule and stop, and the month (0166)', () => {
  const r = { id: 'c1', kind: 'event', subject: 'Our open call', body: 'Join us on Friday.\n\nAsk anything.', button_label: 'See the page', button_path: '/contact', status: 'draft', send_at: null, created_at: '2027-01-02T12:00:00Z', updated_at: '2027-01-02T12:00:00Z', started_at: null, finished_at: null, stop_reason: null, by: 'Ann', people: 0, waiting: 0, sent: 0, failed: 0, skipped: 0, unsubscribed: 0 } as const;
  const at = '2027-03-12T15:00:00Z', d = { blocked: null, people: 250, a_day: 100, today: '2027-01-02', rows: [r, { ...r, id: 'c2', status: 'sending', send_at: at, started_at: at, people: 5, waiting: 1, sent: 3, failed: 1 }],
    calendar: { month: '2027-03', greetings: [{ on: '2027-03-09', name: 'Eid al-Fitr', subject: 'Eid Mubarak', state: 'planned' }], emails: [{ id: 'c2', on: '2027-03-12', at, subject: 'Our open call', kind: 'event', status: 'sending' }] } } as unknown as Parameters<typeof B.marketingDoc>[0];
  assert.match(JSON.stringify(B.marketingDoc(d, {})), /250 people agreed.*takes 3 days/);
  const draft = B.marketingDoc(d, { id: 'c1' }), going = B.marketingDoc(d, { id: 'c2' });
  assert.deepEqual(acts(draft).sort(), ['campaign_remove', 'campaign_save', 'campaign_schedule', 'campaign_test']);
  assert.deepEqual(acts(going), ['campaign_stop']); assert.match(JSON.stringify(going), /"Unsubscribed"/);
  assert.match(JSON.stringify(B.marketingDoc(d, { id: 'gone' })), /not here any more/);
  const month = B.marketingDoc(d, { view: 'calendar' }), titles = month.blocks.flatMap((b) => (b.t === 'list' ? b.items.map((i) => i.title) : []));
  assert.deepEqual(titles, ['Eid al-Fitr', 'Our open call', 'International Day for the Elimination of Racial Discrimination']); assert.match(JSON.stringify(month), /Irish Heritage Month/);
  for (const v of [draft, going, month]) noDash(v);
});
test('team: a second role for who can have one, never for an Admin or oneself (0166)', () => {
  const p = { id: 's1', name: 'Tia Two', role: 'sales', extra: 'finance', now: 'finance', me: false, owner: false, active: true, last_sign_in_at: null };
  const d = B.teamDoc({ rows: [p, { ...p, id: 'a1', name: 'Ann', role: 'admin', extra: null, now: 'admin' }, { ...p, id: 'x1', name: 'Gone', active: false, extra: null, now: 'sales' }] }, null);
  assert.deepEqual(acts(d), ['staff_role_set']); assert.match(JSON.stringify(d), /Sales and Finance, now in Finance/); noDash(d);
  assert.ok(!/"Admin"\]|"value":"admin"/.test(JSON.stringify(forms(d))));
});
test('settings: sections first, one section open, search finds a setting by its plain name, like the website', () => {
  const rows = [{ key: 'ledger.usd_cad', value: '', grp: 'ledger', label: 'usd', is_public: false }, { key: 'ledger_on', value: true, grp: 'ledger', label: 'on', is_public: false }, { key: 'social.topics', value: ['a'], grp: 'social', label: 't', is_public: true }];
  const rules = [{ template: 'staff_x', label: null, default: 'digest' as const, mine: null, locked: false }];
  const lists = (d: ViewDoc) => d.blocks.flatMap((b) => (b.t === 'list' ? b.items : []));
  assert.deepEqual(lists(B.settingsDoc(rows, rules, null)).map((x) => x.title), ['Accounting', 'Social plan', 'Emails to you']);
  assert.deepEqual(lists(B.settingsDoc(rows, rules, 'canadian')).map((x) => x.to), ['/admin/settings?section=accounting#s-ledger.usd_cad']);
  const kinds = (s: string) => forms(B.settingsDoc(rows, rules, null, s)).map((b) => (b as Extract<Block, { t: 'form' }>).fields[0]!.kind);
  assert.deepEqual(kinds('accounting'), ['text', 'switch']); assert.deepEqual(kinds('social'), ['long']); assert.deepEqual(kinds('my-emails'), ['select']);
  assert.equal(B.settingsDoc(rows, rules, null, 'accounting').search, true);
});
test('kpis: bars carry the target tone, week chips', () => {
  const b: H.Board = { week: '2026-11-30', prev: '2026-11-23', next: null, target_min: 5, rate_target_pct: 80, people: [{ id: '1', name: 'A', role: 'sales', claimed: 4, replied: 4, replied_on_time: 2, won: 1, messages_sent: 3, milestones_delivered: 0 }] };
  const ch = H.kpisChart(b)[0] as Extract<Block, { t: 'list' }>;
  assert.equal(ch.items[0]!.id, 'bar:0'); assert.equal(ch.items[0]!.trailing, '50'); assert.equal(ch.items[0]!.badge?.tone, 'warn');
  assert.equal(H.kpisDoc(b).pull?.length, 1);
});
test('bugs: detail has the triage form with the website door name', () => {
  const d = H.bugDoc({ id: 'b', number: 'BUG-1', status: 'new', severity: 'annoying', portal: 'staff', page_path: '/staff', happened: 'It broke', created_at: '2026-01-01T00:00:00Z', fixed_in: null, screenshot_count: 0, reporter: null });
  assert.deepEqual(acts(d), ['bug_report_update']); noDash(d);
});
test('self-healing: money incidents get no save-as-fix; toggle sends a boolean', () => {
  const inc = (money: boolean) => ({ id: 'i', number: 1, title: 'T', detail: null, status: 'escalated' as const, money, last_seen: '', attempts: 0, healed_at: null, healed_by: null, escalation_reason: 'why', resolution_note: null, tried: [] });
  const s = (money: boolean): H.Heal => ({ enabled: true, counts: { open: 0, escalated: 1, healed_7d: 0, healed_by_playbook_7d: 0, attempts_7d: 0 }, incidents: [inc(money)], playbooks: [{ id: 'p', title: 'P', action_label: 'x', enabled: true, successes: 0, failures: 0, disabled_reason: null }], actions: [{ key: 'k', label: 'K' }], server: { reported_at: null, web_tag: null, web_health: null, disk_pct: null, cert_days: null }, note: 'n' });
  assert.ok(acts(H.healDoc(s(false))).includes('heal_save_fix')); assert.ok(!acts(H.healDoc(s(true))).includes('heal_save_fix'));
  assert.ok(acts(H.healDoc(s(true))).includes('heal_playbook_toggle'));
  assert.equal(H.healChart(s(false))[0]!.t, 'list');
});
test('seo: not connected shows the Connect button (the app hand-off act)', () => {
  const link = { status: 'not_connected', account_email: null, property: null, last_sync_at: null, last_error: null, window_start: null, window_end: null, clicks: 0, impressions: 0, ctr: null, position: null, sitemap_path: null, sitemap_at: null, sitemap_error: null };
  const d = H.seoDoc({ link, pages: [], queries: [], striking: [], coverage: {}, wanted: 0, not_indexed: [], runs: [], indexnow: { key_set: false, waiting: 0, sent: 0, failed: 0, last_sent: null }, scope: '' }, false, null);
  assert.deepEqual(acts(d), ['gsc_connect']); noDash(d);
});
test('company documents: upload forms carry a PDF field, every version downloads', () => {
  const l = B.companyDocsDoc([], false, null);
  const f = forms(l)[0] as Extract<Block, { t: 'form' }>;
  assert.equal(f.submit.act, 'company_document_upload');
  const file = f.fields.find((x) => x.kind === 'file') as Extract<typeof f.fields[number], { kind: 'file' }>;
  assert.equal(file.accept, 'application/pdf'); assert.equal(file.maxBytes, 20 * 1024 * 1024); assert.equal(file.required, true);
  const d = B.companyDocDoc({ id: 'd1', kind: 'policy', title: 'Privacy', notes: null, current_version: 2, archived_at: null, versions: [{ version: 2, bytes: 2048, sha256: 'x', note: 'new', uploaded_by: 'A', created_at: '2026-01-02T00:00:00Z' }, { version: 1, bytes: 1024, sha256: 'y', note: null, uploaded_by: null, created_at: '2026-01-01T00:00:00Z' }] });
  assert.deepEqual(acts(d).sort(), ['company_document_set', 'company_document_set', 'company_document_upload', 'file', 'file']);
  const dl = d.blocks.flatMap((b) => (b.t === 'card' ? b.blocks : [b])).find((b) => b.t === 'button' && b.act?.act === 'file') as Extract<Block, { t: 'button' }>;
  assert.deepEqual(dl.act?.params, { kind: 'company', id: 'd1', v: 2, name: 'Privacy' }); noDash(d);
  assert.ok(!forms(B.companyDocDoc({ id: 'd1', kind: 'policy', title: 'P', notes: null, current_version: 1, archived_at: '2026-01-01', versions: [] })).some((b) => (b as Extract<Block, { t: 'form' }>).submit.act === 'company_document_upload'));
});
test('bugs: pictures come as signed image links, whole picture shown', () => {
  const d = H.bugDoc({ id: 'b', number: 'BUG-2', status: 'new', severity: 'cosmetic', portal: 'staff', page_path: '/staff', happened: 'x', created_at: '2026-01-01T00:00:00Z', fixed_in: null, screenshot_count: 2, reporter: null, screenshots: [{ path: 'a' }, { path: 'b' }] }, ['https://tokenrocket.ca/staff/bug-reports/shot?id=b&n=0&sig=s', 'https://tokenrocket.ca/staff/bug-reports/shot?id=b&n=1&sig=s']);
  const imgs = d.blocks.filter((b) => b.t === 'image') as Array<Extract<Block, { t: 'image' }>>;
  assert.equal(imgs.length, 2); assert.equal(imgs[1]!.fit, 'contain'); assert.equal(imgs[0]!.alt, 'Picture 1 of BUG-2');
});
test('investors: a PDF or a link per document, every version opens', () => {
  const d = L.investorsDoc({ investors: [], library: { kinds: [{ key: 'deck', label: 'Deck', items: [{ id: 'i1', title: 'Deck', kind: 'deck', version: 2, file_kind: 'pdf', updated_at: '', updated_on: '2026-01-02', link_url: null, history: [{ id: 'v2', version: 2, created_at: '2026-01-02', file_kind: 'pdf', link_url: null, uploaded_by: 'A', note: null }] }] }] } } as never);
  const deep = (bs: Block[]): Block[] => bs.flatMap((b) => (b.t === 'card' ? [b, ...deep(b.blocks)] : [b]));
  const all = deep(d.blocks);
  const open = all.find((b) => b.t === 'button' && b.act?.act === 'file') as Extract<Block, { t: 'button' }>;
  assert.deepEqual(open.act?.params, { kind: 'investor', id: 'v2', name: 'Deck-v2' });
  const fs = all.filter((b) => b.t === 'form') as Array<Extract<Block, { t: 'form' }>>;
  assert.ok(fs.filter((f) => f.submit.act === 'investor_save_document').every((f) => f.fields.some((x) => x.kind === 'file' && !x.required)));
  assert.ok(!JSON.stringify(d).includes('cannot be chosen')); noDash(d);
});
test('deck and academy build native blocks', () => {
  const d = L.deckDoc({ business: 'T', title: 'Deck', slides: [{ kind: 'title', title: 'T', subtitle: 's' }, { kind: 'figures', title: 'F', figures: [{ label: 'a', value: '1', source: 'x' }] }, { kind: 'updates', title: 'U' }] }, [{ id: 'u', title: 'R', date: null, summary: 's', points: ['p'] }]);
  assert.equal(d.title, 'Deck'); assert.ok(d.blocks.filter((b) => b.t === 'card').length >= 4);
  const a = L.academyDoc({ settings: { pass_bps: 8000, gate: true, updated_at: '' }, paths: [], progress: [], sections: [{ slug: 's-one', title: 'One', blurb: '', edited: false, edited_at: null, lessons: [{ id: 'l', sort: 0, title: 'L', scenes: [{ caption: 'c', points: ['p'] }] }], questions: [{ id: 'q', sort: 0, prompt: 'P', options: ['a', 'b'], answer: 1, explain: '' }] }] } as never);
  assert.ok(acts(a).includes('academy_save')); const f = forms(a)[0] as Extract<Block, { t: 'form' }>; assert.equal((f.fields[0] as { value?: unknown }).value, '80');
});
test('hubs list the pages of each tab', () => {
  for (const g of ['money', 'content', 'team', 'health']) assert.ok((B.hubDoc(g, null).blocks[0] as Extract<Block, { t: 'list' }>).items.length >= 2);
});
test('Admin home starts with what only an Admin decides, then the money, as on the website', () => {
  const home = { decide: [{ count: 1, label: 'transfer matches no invoice', href: '/staff/payments' }], money: { refunds_waiting: 0, refunds_approved: 0, transfers_to_match: 1, open_invoices: 3, overdue_invoices: 0, last_close: null, received: [{ currency: 'usd', month_cents: 61728, year_cents: 61728 }], aging: [{ currency: 'usd', cents: 100000 }, { currency: 'usd', cents: 481729 }] } };
  const d = B.hubDoc('overview', null, [], home), l = d.blocks[0] as Extract<Block, { t: 'list' }>, m = d.blocks[1] as Extract<Block, { t: 'card' }>;
  assert.deepEqual([d.title, l.title, l.items[0]!.title, l.items[0]!.to], ['Admin home', 'Needs your decision', '1 transfer matches no invoice', '/staff/payments']);
  assert.deepEqual((m.blocks[1] as Extract<Block, { t: 'kv' }>).rows[2], ['USD, still owed', 'USD 5,817.29']);
  const h = { client_errors: [{}], bug_reports: [], outbox_queued: 0, outbox_failed: 0, email_jobs_pending: 0, gsc: null, schema: 1 } as unknown as B.Health;
  const figures = B.hubDoc('overview', h, [], { ...home, heal: { open: 1, escalated: 1, healed_7d: 4 } }).blocks.filter((b) => b.t === 'stats').flatMap((b) => (b as Extract<Block, { t: 'stats' }>).items.map((x) => `${x.value} ${x.label}`));
  assert.ok(['1 Browser errors', '4 Fixed by itself, 7 days', '2 Still open'].every((x) => figures.includes(x)), 'the site health figures of the website');
  assert.equal((B.hubDoc('overview', null, [], { decide: [], money: null }).blocks[0] as { text: string }).text, 'Nothing waits for a decision.'); noDash(d);
});
test('reply channels: a card a channel with the kit words, late rows warn', () => {
  const row = { channel: 'chat', label: 'Live chat', on: true, connected: true, missing: null, window_minutes: 10, last_in: '2026-12-19T06:00:00Z', last_reply: null, code_7d: 0, assistant_7d: 1, person_7d: 2, unanswered: 1 };
  const d = H.replyChannelsDoc([row], new Date('2026-12-19T06:30:00Z'));
  const card = d.blocks[1] as Extract<Block, { t: 'card' }>;
  assert.deepEqual((card.blocks[1] as Extract<Block, { t: 'badges' }>).items[0], { text: 'Waiting too long', tone: 'warn' });
  assert.deepEqual((card.blocks[2] as Extract<Block, { t: 'kv' }>).rows[0], ['Last message in', '30 min ago']);
  assert.equal((H.replyChannelsDoc([], new Date()).blocks[1] as Extract<Block, { t: 'list' }>).empty, 'No reply channels yet.'); noDash(d);
});
test('join two accounts: the search, what is refused, what moves, and one press', () => {
  const side = { id: 'a', name: 'Ada Example', email: 'ada@example.test', company: null, country: null, created_at: '2026-12-01', activated_at: '2026-12-02', last_sign_in_at: null, projects: 1 };
  const other = { ...side, id: 'b', email: 'ada.two@example.test' };
  const find = B.joinDoc({ keep: side, twin: { id: 'b', name: 'Ada Example', email: other.email } }, null);
  assert.deepEqual(acts(find), ['find']);
  assert.ok(JSON.stringify(find).includes('/admin/clients/a/join?with=b'));
  assert.ok(JSON.stringify(B.joinDoc({ keep: side, drop: other, twin: null, block: 'One of these accounts is closed.' }, null)).includes('is closed'));
  const d = B.joinDoc({ keep: side, drop: other, twin: null, block: null, moves: { projects: 2, invoices: 1, files: 0 }, same_name: false, no_marketing: true, seen: 'h' }, null), t = JSON.stringify(d);
  assert.deepEqual(acts(d), ['join']);
  assert.ok(t.includes('Moves over: 2 projects, 1 invoice.') && t.includes('neither gets any') && t.includes('The two names differ') && t.includes('/admin/clients/b/join?with=a'));
});
