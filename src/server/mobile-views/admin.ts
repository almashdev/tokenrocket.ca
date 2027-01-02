import { writerState } from '@/features/notes/writer';
import 'server-only';
// Views for the admin area (REQ-094): every /admin page as a server view with auth 'admin'. Each GET reads what the website
// page reads (same app.door call, through mobileDoor); each act is the same door name or rpc as the website's server action.
// Step-up: the website runs every Admin write at aal2 and has no second check; mobileDoor also sends aal2, and the mobile
// sign-in issues a token only after the hub's two-step check, so the rule is the same. The database checks the role again.
import type { ActResult, Block, ViewDoc } from '@almash/kit/native-app/view';
import { refuse, view, type Ctx } from './index';
import { mobileDoor } from './staff-auth';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { settled } from '@/lib/settle';
import { freshSite } from '@/lib/site';
import { SCHEMA_MARKER } from '@/lib/schema-marker';
import { isoDay } from '@almash/kit/time';
import { deck } from '@/content/deck';
import updates from '@/content/deck-updates.json';
import type { DeckUpdate } from '@almash/kit/learn';
import type { ReplyChannelRow } from '@almash/kit/reply-watch/model';
import { parseAdminChange, learnError } from '@almash/kit/learn';
import { greetingForm } from '@almash/kit/greetings/model';
import { adminArchive, adminRead, adminSaveDocument, adminSaveInvestor, adminSendLink } from '@almash/kit/investor';
import { learn } from '@/features/learn/server';
import { investorDeps } from '@/server/investor';
import { decisionsFor, setupFor } from '@/features/portal/needs';
import { fieldOf, parse } from '../../features/portal/settings-model.ts';
import * as B from './admin-build';
import * as H from './admin-build-health';
import * as L from './admin-build-learn';
import { emailAct } from './staff';
import { startView } from './view-as';
import { bugShots, staffFile } from './staff-files';
import { agentOverview } from '../agents';
import { agentActs } from './agents';
import { agentsDoc } from './agents-view';
import { joinAccounts } from '../client-join';
import type { Join } from '../../features/clients/join.ts';
import { gscConnect, gscFinishApp } from './gsc-app';
import { saveCompanyDocument } from '@/server/company-documents';

type St = NonNullable<Ctx['staff']>;
const me = (c: Ctx): St => c.staff as St;
const q = (c: Ctx) => c.query.get('q');
const read = <T>(c: Ctx, name: string, p: Record<string, unknown> = {}, call: 'admin_read' | 'staff_read' = 'admin_read') => mobileDoor<T>(me(c), call, name, p);
const UUID = /^[0-9a-f-]{36}$/;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** The door params a website form would send: a ticked switch is "on", an unticked one is left out, empty values stay. */
export function plain(b: Record<string, unknown>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(b)) { if (v === true) o[k] = 'on'; else if (v !== false && v !== null && v !== undefined) o[k] = v; }
  return o;
}
/** Typed as on the website's Settings page and read the same way (settings-model.ts): plain numbers, one per line, words as they are. */
async function settingSave(c: Ctx): Promise<ActResult> {
  const key = str(c.body.key), row = (await read<{ rows: B.SettingRow[] }>(c, 'settings')).rows.find((r) => r.key === key);
  if (!row) return refuse('not_found', 'That setting does not exist.', 404);
  const f = fieldOf(row), p = parse(f.kind, f.kind === 'switch' ? String(c.body.value === true || c.body.value === 'true') : str(c.body.value), row.value);
  if (!p.ok) return refuse('bad_request', p.message);
  await mobileDoor(me(c), 'admin_do', 'setting_set', { key, value: p.value });
  return { message: 'Saved.' };
}
const door = (name: string, fix: (b: Record<string, unknown>) => Record<string, unknown> = plain, message = 'Saved.') => async (c: Ctx): Promise<ActResult> => {
  await mobileDoor(me(c), 'admin_do', name, fix(c.body));
  return { message };
};
const run = (fn: 'heal_resolve' | 'heal_save_fix' | 'heal_playbook_toggle', p: (b: Record<string, unknown>) => Record<string, unknown>, done: (b: Record<string, unknown>) => string) => async (c: Ctx): Promise<ActResult> => {
  await rpc(fn, { p_by: me(c).id, p: p(c.body) });
  return { message: done(c.body) };
};
const form = (b: Record<string, unknown>): FormData => { const f = new FormData(); for (const [k, v] of Object.entries(b)) f.set(k, v === true ? 'on' : v === false || v == null ? '' : String(v)); return f; };
const investor = (fn: typeof adminSaveInvestor) => async (c: Ctx): Promise<ActResult> => {
  const f = form(Object.fromEntries(Object.entries(c.body).filter(([, v]) => !(v instanceof Blob))));
  // a PDF picked on the phone arrives as a File (multipart); the kit reads it exactly as from the website form
  if (c.body.file instanceof Blob && c.body.file.size > 0) f.set('file', c.body.file);
  const r = await fn(investorDeps(), me(c).id, f);
  if (!r.ok) return refuse('refused', r.message, 422);
  return { message: r.message };
};

/** A page with a chart strip: `?chart=1` answers the chart blocks only (the app draws them above the page). */
function charted<T>(route: string, load: (c: Ctx) => Promise<T>, build: (d: T, c: Ctx) => ViewDoc, chart: (d: T) => Block[], acts?: Record<string, (c: Ctx) => Promise<ActResult>>) {
  view({ route, auth: 'admin', acts, get: async (c) => { const d = await load(c); return c.query.get('chart') === '1' ? { title: '', blocks: chart(d) } : build(d, c); } });
}
/** A company document or a new version of one, from the phone: the website's own upload (src/server/company-documents.ts). */
const companyUpload = async (c: Ctx): Promise<ActResult> => {
  const b = c.body, r = await saveCompanyDocument(me(c).id, { id: str(b.id), title: str(b.title), kind: str(b.kind), notes: str(b.notes), note: str(b.note) }, b.file);
  return r.ok ? { message: 'Saved.' } : refuse('refused', r.message, 422);
};
const plainView = <T>(route: string, load: (c: Ctx) => Promise<T>, build: (d: T, c: Ctx) => ViewDoc, acts?: Record<string, (c: Ctx) => Promise<ActResult>>) => view({ route, auth: 'admin', acts, get: async (c) => build(await load(c), c) });

// ---- overview and the tab hubs
plainView('/admin', async (c) => {
  // the same reads as the website's Admin home; one that fails leaves its part out, never the whole page
  const all = <T>(name: string, p: Record<string, unknown> = {}, call: 'admin_read' | 'staff_read' = 'admin_read') => settled(read<T>(c, name, p, call), name).then((r) => r.value);
  const counts = (name: string, p: Record<string, unknown> = {}) => all<{ counts: Record<string, number> }>(name, p, 'staff_read').then((r) => r?.counts);
  const [h, wallets, prices, set, seo, m, heal, reviews, bugs, social, clients, projects] = await Promise.all([read<B.Health>(c, 'health'), all<{ wallets: Array<{ active: boolean }> }>('wallets'), all<{ items: Array<{ active: boolean }> }>('prices'), all<{ rows: Array<{ key: string; value: unknown }> }>('settings'), all<H.Pages>('seo_pages'),
    all<B.Received>('money', {}, 'staff_read'), settled(rpc<{ counts: { open: number; escalated: number; healed_7d: number } }>('heal_status', { p_by: me(c).id }), 'heal').then((r) => r.value), counts('reviews'), counts('bug_reports', { limit: 1 }), counts('social'),
    all<{ rows: Array<{ delete_asked_at: string | null; closed_at: string | null }> }>('clients', { limit: 200 }), all<{ rows: Array<{ asks: number }> }>('projects', { status: 'now', limit: 200 }, 'staff_read')]);
  const decide = decisionsFor({ money: m, reviews, bugs, drafts: social?.draft, closing: clients?.rows.filter((x) => x.delete_asked_at && !x.closed_at).length, asks: projects?.rows.filter((p) => p.asks > 0).length, failed_emails: h.outbox_failed, escalated: heal?.counts.escalated });
  const setup = setupFor({ settings: Object.fromEntries((set?.rows ?? []).map((r) => [r.key, r.value])), wallets: wallets ? wallets.wallets.filter((w) => w.active).length : null, prices: prices ? prices.items.filter((i) => i.active).length : null, gsc: h.gsc?.status === 'connected', chains: seo ? seo.chains.filter((x) => x.delivers).length : null, seo_prices: seo ? seo.prices.length : null });
  return { h, setup, home: { decide, money: m ?? null, heal: heal?.counts ?? null } };
}, (d) => B.hubDoc('overview', d.h, d.setup, d.home));
plainView('/admin/hub/:group', async (c) => (c.params.group === 'health' ? read<B.Health>(c, 'health') : null), (h, c) => (B.PAGES[c.params.group ?? ''] ? B.hubDoc(c.params.group ?? '', h) : refuse('not_found', 'That does not exist.', 404)));

// ---- clients, money, content, team
plainView('/admin/clients', (c) => read<{ rows: B.Client[] }>(c, 'clients', { limit: 200 }), (r, c) => B.clientsDoc(r.rows, q(c), c.query.get('history')), { view_as: startView('client'), client_email: (c) => emailAct(c, 'client_email', str(c.body.id)), client_close: door('client_close', (b) => ({ id: str(b.id) }), 'The account is closed.') });
plainView('/admin/clients/:id/join', (c) => read<Join>(c, 'client_join', { keep: c.params.id, drop: c.query.get('with') ?? '', email: c.query.get('email') ?? '' }), (r, c) => B.joinDoc(r, c.query.get('email')), {
  find: async (c) => ({ to: `/admin/clients/${c.params.id}/join?${new URLSearchParams({ email: str(c.body.email).trim().slice(0, 254) })}` }),
  join: async (c) => {
    await joinAccounts((p) => mobileDoor(me(c), 'admin_do', 'client_join', p), { keep: c.params.id ?? '', drop: c.query.get('with') ?? '', seen: str(c.body.seen), sure: c.body.sure === true || c.body.sure === 'true' });
    return { message: 'The accounts are joined. Both addresses got an email.', to: `/admin/clients?history=${c.params.id}` };
  } });
plainView('/admin/emails', (c) => read<{ rows: B.Outbox[]; suppressed: number }>(c, 'outbox', { limit: 100 }), (r, c) => B.emailsDoc(r, q(c)));
const MAIL_DRAFT = ['id', 'kind', 'subject', 'body', 'button_label', 'button_path'];
const mail = (name: string, keys: string[], to?: (id: string) => string) => async (c: Ctx): Promise<ActResult> => {
  const r = await mobileDoor<{ id?: string; note?: string }>(me(c), 'admin_do', name, Object.fromEntries(keys.map((k) => [k, str(c.body[k])])));
  return { message: r.note, ...(to && { to: to(r.id ?? '') }) };
};
type Mails = { greet?: Parameters<typeof B.greetingsDoc>[0]; mail?: Parameters<typeof B.marketingDoc>[0] };
plainView('/admin/greetings', async (c): Promise<Mails> => (c.query.get('view') === 'greetings' ? { greet: await read(c, 'greetings') } : { mail: await read(c, 'campaigns', { month: c.query.get('month') ?? '' }) }),
  (r, c) => (r.greet ? B.greetingsDoc(r.greet, q(c)) : B.marketingDoc(r.mail!, { view: c.query.get('view'), id: c.query.get('id'), q: q(c) })), {
    greeting_save: door('greeting_save', (b) => greetingForm(form(b))), campaign_save: mail('campaign_save', MAIL_DRAFT, (id) => `/admin/greetings?id=${id}`), campaign_test: mail('campaign_test', ['id']),
    campaign_schedule: mail('campaign_schedule', ['id', 'day', 'hour']), campaign_stop: mail('campaign_stop', ['id']), campaign_remove: mail('campaign_remove', ['id'], () => '/admin/greetings') });
plainView('/admin/team', (c) => read<Parameters<typeof B.teamDoc>[0]>(c, 'staff'), (r, c) => B.teamDoc(r, q(c)), { staff_role_set: mail('staff_role_set', ['id', 'role']) });
plainView('/admin/audit', (c) => read<Parameters<typeof B.auditDoc>[0]>(c, 'audit', { limit: 200 }), (r, c) => B.auditDoc(r, q(c)));
plainView('/admin/notes', (c) => read<{ rows: B.NoteRow[] }>(c, 'notes'), (r, c) => B.notesAdminDoc(r, q(c), writerState(process.env)), { note_set: door('note_set', (b) => ({ slug: str(b.slug), live: str(b.live) })) });
plainView('/admin/redirects', (c) => read<Parameters<typeof B.redirectsDoc>[0]>(c, 'redirects'), (r, c) => B.redirectsDoc(r, q(c)), {
  redirect_save: door('redirect_save', (b) => ({ from: str(b.from), to: str(b.to), code: Number.parseInt(str(b.code) || '301', 10) })),
  redirect_delete: door('redirect_delete', (b) => ({ from: str(b.from) }), 'The redirect is removed.') });
const paged = (name: string) => async (c: Ctx): Promise<ActResult> => { const r = await door(name)(c); freshSite(); return r; };   // the site's team list is read afresh
plainView('/admin/pages', (c) => read<Parameters<typeof B.pagesDoc>[0]>(c, 'pages'), (r, c) => B.pagesDoc(r, q(c)), { page_takedown: paged('page_takedown'), plan_grant: paged('plan_grant'), plan_grant_end: paged('plan_grant_end') });
plainView('/admin/wallets', (c) => read<B.Wallets>(c, 'wallets', {}), (w) => B.walletsDoc(w), {
  wallet_save: door('wallet_save', (b) => ({ chain: str(b.chain), address: str(b.address), label: str(b.label), xpub: str(b.xpub) })),
  wallet_retire: door('wallet_retire', (b) => ({ id: str(b.id) }), 'The wallet is no longer used.'),
  asset_save: door('asset_save', (b) => ({ code: str(b.code), confirmations: str(b.confirmations), enabled: str(b.enabled) })) });
plainView('/admin/prices', (c) => read<Parameters<typeof B.pricesDoc>[0]>(c, 'prices'), (r) => B.pricesDoc(r), { price_save: door('price_save') });
plainView('/admin/sow', (c) => read<Parameters<typeof B.sowDoc>[0]>(c, 'sow'), (a) => B.sowDoc(a), { sow_publish: door('sow_publish', (b) => ({ title: str(b.title), body: str(b.body) }), 'Published as a new version.') });
plainView('/admin/alerts', (c) => read<{ rows: B.Rule[] }>(c, 'alert_rules'), (r) => B.alertsDoc(r), { alert_rule_save: door('alert_rule_save', B.alertParams) });
plainView('/admin/settings', async (c) => ({ r: await read<{ rows: B.SettingRow[] }>(c, 'settings'), rules: await rpc<B.EmailRule[]>('admin_email_rules_read', { p_by: me(c).id }) }), (d, c) => B.settingsDoc(d.r.rows, d.rules, q(c), c.query.get('section')), {
  setting_set: settingSave,
  email_rule_set: async (c) => { await rpc('admin_email_rule_set', { p_by: me(c).id, p: { template: str(c.body.template), mode: str(c.body.mode) || null } }); return { message: 'Saved.' }; } });
plainView('/admin/company-documents', (c) => read<{ documents: B.CompanyDoc[] }>(c, 'company_documents', { archived: c.query.get('status') === 'archived' }), (r, c) => B.companyDocsDoc(r.documents, c.query.get('status') === 'archived', q(c)), { company_document_upload: companyUpload });
plainView('/admin/company-documents/:id', async (c) => { const id = c.params.id ?? ''; if (!UUID.test(id)) refuse('not_found', 'That does not exist.', 404); return read<B.CompanyDocFull>(c, 'company_documents', { id }).catch(() => refuse('not_found', 'That does not exist.', 404)); }, (d) => B.companyDocDoc(d), {
  company_document_set: door('company_document_set', (b) => (b.archived !== undefined ? { id: str(b.id), archived: str(b.archived) } : { id: str(b.id), title: str(b.title), kind: str(b.kind), notes: str(b.notes) })),
  company_document_upload: companyUpload, file: staffFile });

// ---- health, stats, kpis, bug reports, seo, self-healing (with a chart strip)
charted('/admin/health', (c) => read<B.Health>(c, 'health'), (h) => H.healthDoc(h, SCHEMA_MARKER), H.healthChart);
charted('/admin/stats', (c) => read<{ rows: B.Stat[] }>(c, 'stats'), (r) => B.statsDoc(r.rows), (r) => B.statsChart(r.rows), { stat_save: door('stat_save', (b) => ({ code: str(b.code), value: str(b.value), source_note: str(b.source_note) })) });
charted('/admin/kpis', (c) => { const w = c.query.get('week'); return read<H.Board>(c, 'kpis', { week: w && /^\d{4}-\d{2}-\d{2}$/.test(w) ? w : null }); }, (b) => H.kpisDoc(b), H.kpisChart);
view({ route: '/admin/bug-reports', auth: 'admin', get: async (c) => {
  const s = c.query.get('status');
  const st = s && ['new', 'triaged', 'fixed', 'wont_fix', 'open'].includes(s) ? s : 'open';
  return H.bugsDoc(await read<{ reports: H.Bug[]; counts: Record<string, number> }>(c, 'bug_reports', { status: st, mine: false }, 'staff_read'), st, q(c));
} });
view({ route: '/admin/bug-reports/:id', auth: 'admin', acts: { bug_report_update: door('bug_report_update', (b) => ({ id: str(b.id), status: str(b.status), fixed_in: str(b.fixed_in), note: str(b.note) })) }, get: async (c) => {
  const id = c.params.id ?? '';
  if (!UUID.test(id)) return refuse('not_found', 'That does not exist.', 404);
  const b = await read<H.Bug>(c, 'bug_reports', { id }, 'staff_read').catch(() => refuse('not_found', 'That does not exist.', 404));
  return H.bugDoc(b, await bugShots(me(c), b.id, b.screenshots?.length ?? 0));
} });
charted('/admin/seo', (c) => read<H.Seo>(c, 'seo'), (d, c) => H.seoDoc(d, env.dataMode === 'fake', q(c)), H.seoChart, { gsc_connect: gscConnect, gsc_finish: gscFinishApp, gsc_sync_now: door('gsc_sync_now', () => ({}), 'The next tick will sync.'), gsc_disconnect: door('gsc_disconnect', () => ({}), 'Search Console is disconnected.'), rewrite_done: door('rewrite_done', (b) => ({ id: str(b.id), status: str(b.status) })) });
plainView('/admin/seo/pages', (c) => read<H.Pages>(c, 'seo_pages'), (d, c) => H.seoPagesDoc(d, env.dataMode === 'fake', isoDay(), q(c)), {
  seo_chain_save: door('seo_chain_save'), seo_fact_save: door('seo_fact_save'), seo_price_save: door('seo_price_save'), seo_price_delete: door('seo_price_delete', (b) => ({ id: str(b.id) })) });
charted('/admin/self-healing', (c) => rpc<H.Heal>('heal_status', { p_by: me(c).id }), (s) => H.healDoc(s), H.healChart, {
  heal_resolve: run('heal_resolve', (b) => ({ incident: str(b.incident), note: str(b.note) }), () => 'Resolved.'),
  heal_save_fix: run('heal_save_fix', (b) => ({ incident: str(b.incident), action: str(b.action) }), () => 'Saved to the fix library and resolved.'),
  heal_playbook_toggle: run('heal_playbook_toggle', (b) => ({ id: str(b.id), enabled: b.enabled === true || b.enabled === 'true' }), (b) => (b.enabled === true || b.enabled === 'true' ? 'Switched on.' : 'Switched off.')) });

plainView('/admin/reply-channels', () => rpc<ReplyChannelRow[]>('reply_channel_matrix', {}), (rows) => H.replyChannelsDoc(rows, new Date()));
plainView('/admin/lens', (c) => rpc<H.LensOverview>('lens_read', { p_by: me(c).id, p_aal: 'aal2', p_name: 'lens_overview', p: { days: 7 } }), (d) => H.lensDoc(d));

plainView('/admin/agents', (c) => agentOverview(me(c).id), (d) => agentsDoc(d, '/admin/agents'), agentActs);

// ---- investors, academy, deck
plainView('/admin/investors', (c) => adminRead(investorDeps(), me(c).id), (d) => L.investorsDoc(d), { view_as: startView('investor'),
  investor_save: investor(adminSaveInvestor), investor_send_link: investor(adminSendLink), investor_save_document: investor(adminSaveDocument), investor_archive: investor(adminArchive), file: staffFile });
plainView('/admin/academy', (c) => learn.admin(me(c).id), (d) => L.academyDoc(d), {
  academy_save: async (c) => {
    const change = parseAdminChange(form(c.body));
    if (!change) return refuse('bad_request', 'That change was not understood.');
    try { await learn.save(me(c).id, change); } catch (e) { return refuse('refused', learnError(e), 422); }
    return { message: 'Saved.' };
  } });
plainView('/admin/deck', async () => null, () => L.deckDoc(deck, updates as DeckUpdate[]));
