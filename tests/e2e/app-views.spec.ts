import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import type { Act, Block, Field, ViewDoc } from '@almash/kit/native-app/view';
import { CONTROL_PORT } from './stack.ts';

// Every screen of the phone app, for every role, against the running server (REQ-032). One test makes real data through the
// app's own forms (enquiry with its bot check, proposal, signature, crypto deposit, investor invitation), then signs in as
// each role the way the app does and follows every link of every page. It fails on a page that does not open, an empty page,
// a block or a screen part the app cannot draw, a link the app has no screen for, words such as "undefined", and an action
// the server does not know. The app draws the same at every width, so it runs once, in the desktop project.
const app = createRequire(import.meta.url);   // the app's package is not a module package, so its files are required, not imported
const { solve } = app('../../apps/tokenrocket-native/src/bot-check.ts') as typeof import('../../apps/tokenrocket-native/src/bot-check.ts');
const { navFor } = app('../../apps/tokenrocket-native/src/portals/staff-nav.ts') as typeof import('../../apps/tokenrocket-native/src/portals/staff-nav.ts');
const { safePath } = app('../../apps/tokenrocket-native/src/path.ts') as typeof import('../../apps/tokenrocket-native/src/path.ts');
const { UPDATE, safeDoc } = app('../../apps/tokenrocket-native/src/safe-doc.ts') as typeof import('../../apps/tokenrocket-native/src/safe-doc.ts');
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-tAc', q], { encoding: 'utf8' }).trim();
type Out = { status: number; body: { ok: boolean; data?: Record<string, unknown>; error?: string } };
type Doc = ViewDoc & { path?: string };

const base = () => test.info().project.use.baseURL!;
let calls = 0;
/** One call as the app makes it. Every 100 calls come from another address: the limit per address is for people, not for this walk. */
async function api(method: 'GET' | 'POST', path: string, token?: string | null, body?: unknown): Promise<Out> {
  const r = await fetch(`${base()}/api/m/v1${path}`, { method, headers: { 'x-tr-build': '1', 'cf-connecting-ip': `198.51.100.${1 + (Math.floor(calls++ / 100) % 250)}`, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { status: r.status, body: await r.json() as Out['body'] };
}
const inside = (blocks: Block[]): Block[] => blocks.flatMap((b) => [b, ...(b.t === 'card' || b.t === 'panel' ? inside(b.blocks) : [])]);
async function open(path: string, token?: string | null): Promise<Doc> {
  const r = await api('GET', `/v${path}`, token);
  expect(r.body.ok, `${path}: ${r.status} ${r.body.error ?? ''}`).toBe(true);
  return r.body.data as unknown as Doc;
}
/** A form with a file, as the app sends it: multipart. */
async function upload(path: string, act: string, values: Record<string, string>, file: [field: string, name: string, mime: string, bytes: Uint8Array], token: string): Promise<Out> {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  f.set(file[0], new File([file[3] as BlobPart], file[1], { type: file[2] }));
  const r = await fetch(`${base()}/api/m/v1/v${path}?act=${act}`, { method: 'POST', headers: { 'x-tr-build': '1', authorization: `Bearer ${token}` }, body: f });
  return { status: r.status, body: await r.json() as Out['body'] };
}
/** Fill in a form of a page the way the app does (its own starting values, then what the person types) and send it. */
async function submit(path: string, act: string, typed: Record<string, unknown>, token?: string | null, extra: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const all = inside((await open(path, token)).blocks);
  const forms = all.filter((b) => b.t === 'form' && b.submit.act === act);
  // a page can hold the same act twice (a new document, a new version of one): the one with the fields that are typed
  const form = forms.find((b) => b.t === 'form' && Object.keys(typed).every((k) => b.fields.some((f) => f.id === k))) ?? forms[0], button = all.find((b) => b.t === 'button' && b.act?.act === act);
  expect(form ?? button, `${path} offers ${act}`).toBeTruthy();
  const values: Record<string, unknown> = {};
  if (form?.t === 'form') {
    for (const f of form.fields as Field[]) if (f.kind !== 'file') values[f.id] = f.value ?? (f.kind === 'switch' ? false : '');
    for (const k of Object.keys(typed)) expect(k in values, `${path} has the field ${k}`).toBe(true);
  }
  const a: Act | undefined = form?.t === 'form' ? form.submit : button?.t === 'button' ? button.act : undefined;
  const r = await api('POST', `/v${path}${path.includes('?') ? '&' : '?'}act=${act}`, token, { ...values, ...typed, ...a?.params, ...extra });
  expect(r.body.ok, `${path} ${act}: ${r.status} ${r.body.error ?? ''}`).toBe(true);
  return r.body.data!;
}
/** The staff sign-in as the app runs it: start, the hub in the browser, "Continue to the app", the callback's code, the exchange. */
async function staffToken(page: import('@playwright/test').Page, role: string): Promise<string> {
  await page.context().clearCookies();
  expect((await fetch(`http://127.0.0.1:${CONTROL_PORT}/role/${role}`, { method: 'POST' })).status).toBe(204);
  const start = (await api('POST', '/auth/staff/start', null, {})).body.data as { url: string; verifier: string; state: string };
  await page.goto(start.url);
  await page.getByRole('button', { name: 'Continue to the app' }).click();
  await expect(page).toHaveURL(/\/app\/staff-callback\?/);
  // the page the browser shows when the phone did not open the app: its button carries the same answer
  const back = new URL((await page.getByRole('link', { name: 'Open the app' }).getAttribute('href'))!);
  expect(back.protocol).toBe('tokenrocket:');
  expect(back.searchParams.get('state')).toBe(start.state);
  const r = await api('POST', '/auth/staff/exchange', null, { code: back.searchParams.get('code'), verifier: start.verifier });
  expect(r.body.ok, `sign in as ${role}: ${r.body.error ?? ''}`).toBe(true);
  return (r.body.data as { token: string }).token;
}

// ---- what the app can draw, read from its own source
const src = (f: string) => readFileSync(new URL(`../../apps/tokenrocket-native/${f}`, import.meta.url), 'utf8');
const SCREENS = ['site', 'account', 'staff'].flatMap((k) => [...src(`src/routes-${k}.ts`).matchAll(/^ {2,}\[?\['(\/[^']*)'|, \['(\/[^']*)'/gm)].map((m) => (m[1] ?? m[2])!)).concat('/admin', '/admin/*');
// a public page with no screen of its own is drawn by the generic one
const PUBLIC = /^\/(services|cost|compare|crypto|crypto-list|in|notes|about|faq|how-we-work|privacy|terms|cancellation-policy|careers|guide|more|search|tools|playbooks|case-studies|reviews|p)(\/|$)/;
const matches = (route: string, path: string): boolean => { const a = route.split('/').filter(Boolean), b = path.split('/').filter(Boolean), star = a.at(-1) === '*'; return (star ? b.length >= a.length - 1 : a.length === b.length) && a.every((s, i) => s === '*' || s.startsWith(':') || s === b[i]); };
const hasScreen = (p: string) => PUBLIC.test(p) || SCREENS.some((r) => matches(r, p));
const CUSTOM = new Set([...src('src/ViewScreen.tsx').matchAll(/^ {4}['"]?([a-z-]+)['"]?: \(/gm)].map((m) => m[1]!));
/** Screens that draw themselves: they read no page document at this address. */
const OWN = new Set(['/chat', '/account/sign-in', '/account/notifications', '/sign-in']);
const BAD = /NEXT_REDIRECT|\bundefined\b|\bNaN\b|\[object |\bInvalid Date\b|\u2014|\u2013|m\.\.(\s|$)| \. |(^|[\s(])null([\s,.)]|$)/;
/** Pages of one kind are the same page with other data: a few of each are enough. */
const kind = (p: string) => p.split('?')[0]!.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id').replace(/^\/(crypto|crypto-list|in|services|cost|compare|staff\/academy|notes)\/.+/, (_m, a: string) => `/${a}/${p.split('?')[0]!.split('/').length}`);

interface Walk { pages: Map<string, Doc>; acts: Map<string, { path: string; act: string }>; problems: string[] }
async function walk(starts: string[], token: string | null, allowed: (p: string) => boolean): Promise<Walk> {
  const w: Walk = { pages: new Map(), acts: new Map(), problems: [] }, queue = [...starts], seen = new Set(starts), kinds = new Map<string, number>();
  while (queue.length) {
    const path = queue.shift()!, bare = path.split('?')[0]!;
    const n = kinds.get(kind(path)) ?? 0;
    if (n >= 8) continue;
    kinds.set(kind(path), n + 1);
    const r = await api('GET', `/v${path}`, token);
    if (!r.body.ok) { w.problems.push(`${path}: ${r.status} ${r.body.error}`); continue; }
    const d = r.body.data as unknown as Doc;
    w.pages.set(path, d);
    if ((!d.title?.trim() && path !== '/') || !d.blocks?.length)   // the home screen draws its own headline
      w.problems.push(`${path}: an empty page`);
    const all = inside(d.blocks), safe = inside(safeDoc(d).blocks);
    if (all.some((b) => b.t === 'list' && b.items.length > 260)) w.problems.push(`${path}: a list too long for a phone`);
    if (safe.includes(UPDATE)) w.problems.push(`${path}: a block the app cannot draw`);
    for (const b of all) if (b.t === 'custom' && !CUSTOM.has(b.key)) w.problems.push(`${path}: the app has no part "${b.key}"`);
    const words: string[] = [], tos: string[] = [], acts: Act[] = [];
    JSON.stringify([d.blocks, d.pull ?? [], d.title], (k, v: unknown) => {
      if (typeof v === 'string' && !['to', 'src', 'value', 'id', 'act', 'params'].includes(k)) words.push(v);
      if (k === 'to' && typeof v === 'string') tos.push(v);
      if (k === 'params') return undefined;
      if (v && typeof v === 'object' && 'act' in v && typeof v.act === 'string') acts.push(v as Act);
      return v;
    });
    for (const x of words) if (BAD.test(x)) w.problems.push(`${path}: words "${x.slice(0, 90)}"`);
    for (const a of acts) w.acts.set(`${kind(path)} ${a.act}`, { path, act: a.act });
    for (const t of new Set(tos)) {
      if (/^(https:|mailto:|tg:)/.test(t) || t.startsWith('#')) continue;
      const to = t.split('#')[0]!;
      if (to.startsWith(`${base()}/`)) continue;
      if (!safePath(to) || !hasScreen(to.split('?')[0]!)) { w.problems.push(`${path}: the link ${to} has no screen`); continue; }
      if (OWN.has(to.split('?')[0]!) || seen.has(to) || !allowed(to)) continue;
      seen.add(to); queue.push(to);
    }
    if (d.search && !/[?&]q=/.test(path)) { const p = `${bare}?q=zzqq`; if (!seen.has(p)) { seen.add(p); queue.push(p); } }
  }
  return w;
}
/** Every action a page offers is one the server knows. An empty form is refused in plain words; it never breaks. */
async function actionsAnswer(w: Walk, token: string | null): Promise<string[]> {
  const bad: string[] = [];
  for (const { path, act } of w.acts.values()) {
    if (act === 'sign_out') continue;
    // the enquiry form on the home and service pages is sent to the contact page's action (SiteEnquiry.tsx)
    const at = token === null && ['send', 'save'].includes(act) && !path.startsWith('/investor') ? '/contact' : path;
    const r = await api('POST', `/v${at}${at.includes('?') ? '&' : '?'}act=${act}`, token, {});
    if (r.body.ok) continue;
    if (r.status >= 500 && r.status !== 503) bad.push(`${path} ${act}: ${r.status}`);
    if (/Unknown action|That did not work\. Try again|nothing was changed\. If it happens again/.test(r.body.error ?? '')) bad.push(`${path} ${act}: ${r.status} ${r.body.error}`);
  }
  return bad;
}

test('every screen of the phone app, for every role', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop-1440', 'the app is the same at every width of this site');
  test.setTimeout(420_000);
  const tag = 'phoneapp', email = `${tag}@example.test`;

  // a visitor sends the enquiry form, with the phone's bot check
  const check = (await api('POST', '/v/contact?act=check', null, {})).body.data as { question: string; bits: number };
  const answer = await solve(check.question, check.bits);
  const install = '3f2b8a10-0000-4000-8000-000000000001';
  const enquiry = { name: 'Uma Example', email, project_name: 'Aurora', stage: 'pre-launch', budget_band: '25k-50k', message: 'We launch in spring.', consent: true };
  expect((await api('POST', '/v/contact?act=send', null, { ...enquiry, install, question: check.question, answer: 'x' })).body.ok, 'a wrong answer is refused').toBe(false);
  await new Promise((r) => setTimeout(r, 2200));
  const sent = await api('POST', '/v/contact?act=send', null, { ...enquiry, install, question: check.question, answer });
  expect(sent.body.ok, sent.body.error).toBe(true);
  expect((await api('POST', '/v/contact?act=send', null, { ...enquiry, install, question: check.question, answer })).body.ok, 'one answer sends one form').toBe(false);
  const enq = sql(`select e.id from app.enquiry e join app.lead l on l.id = e.lead_id where l.email = '${email}'`);

  // an Admin sets the wallet and invites an investor; Sales writes and sends the proposal
  const admin = await staffToken(page, 'admin');
  if (!sql(`select 1 from app.crypto_wallet where chain = 'base' and active limit 1`)) await submit('/admin/wallets', 'wallet_save', { chain: 'base', address: '0x52908400098527886E0F7030069857D2E4169EE7' }, admin);
  await submit('/admin/investors', 'investor_save', { name: 'Ivo Example', email: 'ivo@example.test' }, admin);
  await submit('/admin/investors', 'investor_save_document', { title: 'Deck', link_url: 'https://tokenrocket.ca/about' }, admin);
  // 0166: a marketing email is written, tested and thrown away in the app
  const mail = String((await submit('/admin/greetings?id=new', 'campaign_save', { subject: 'News from the app', body: 'Two new guides are on the site.' }, admin)).to);
  for (const a of ['campaign_test', 'campaign_remove']) await submit(mail, a, {}, admin);
  await submit('/admin/greetings?id=new', 'campaign_save', { subject: 'A draft to open', body: 'Two new guides are on the site.' }, admin);
  const sales = await staffToken(page, 'sales');
  // 0166: an Admin gives a second role, and the same token opens the pages of the role the person is in
  const sid = sql(`select id from app.staff where role = 'sales' and active order by last_sign_in_at desc nulls last limit 1`);
  await submit('/admin/team', 'staff_role_set', { role: 'finance' }, admin, { id: sid });
  expect((await api('GET', '/v/staff/money', sales)).body.ok).toBe(false);
  await submit('/staff', 'role_switch', {}, sales); await open('/staff/money', sales);
  await submit('/staff', 'role_switch', {}, sales); expect((await api('GET', '/v/staff/money', sales)).body.ok).toBe(false);
  sql(`update app.staff set extra_role = null where id = '${sid}'`);
  // the live map asks for itself every few seconds: Sales get an answer, nobody else, and a signed-out phone is told to sign in
  expect(Object.keys((await api('GET', '/live-map?now=1', sales)).body.data!)).toEqual(expect.arrayContaining(['at', 'live_now', 'mark', 'now']));
  expect((await api('GET', '/live-map', sales)).body.data).toHaveProperty('pins');
  for (const [who, code] of [[null, 'auth'], [await staffToken(page, 'delivery'), 'not_found']] as const) expect((await api('GET', '/live-map?now=1', who)).body).toMatchObject({ ok: false, code });
  await submit(`/staff/leads/${sql(`select lead_id from app.enquiry where id = '${enq}'`)}`, 'lead_claim', {}, sales);
  await submit(`/staff/proposals/${enq}`, 'save', { summary: 'Launch the Aurora community.', line_name_0: 'Launch strategy', line_amount_0: '8000', ms_title_0: 'Strategy', ms_week_0: '1' }, sales);
  await submit(`/staff/proposals/${enq}`, 'send', {}, sales);
  await submit('/staff/tasks', 'task_add', { title: 'Call the client' }, sales);

  // files: a problem report with a picture, a company document up and down again; a text that says it is a PDF is refused
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const report = await upload('/staff/bug-reports', 'report', { happened: 'The task list was empty after I opened it from an alert.', expected: 'My tasks.', severity: 'annoying', screen: 'Tasks' }, ['picture_1', 'screen.png', 'image/png', png], sales);
  expect(report.body.ok, report.body.error).toBe(true);
  expect(sql(`select jsonb_array_length(to_jsonb(screenshots)) from app.bug_report order by created_at desc limit 1`)).toBe('1');
  // this version sends the pictures ahead, each with a key, and the report names them (REQ-112)
  const send = async (token: string | null, act: string, key: string, body: FormData | string) => {
    const r = await fetch(`${base()}/api/m/v1/v/staff/bug-reports?act=${act}`, { method: 'POST', body, headers: { 'x-tr-build': '2', 'idempotency-key': key, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(typeof body === 'string' ? { 'content-type': 'application/json' } : {}) } });
    return { status: r.status, body: await r.json() as Out['body'] };
  };
  const picture = (token: string | null, key: string, bytes: Uint8Array = png) => { const f = new FormData(); f.set('file', new File([bytes as BlobPart], 'a.png', { type: 'image/png' })); return send(token, 'picture', key, f); };
  const keys = [randomUUID(), randomUUID(), randomUUID()], names: string[] = [];
  for (const k of keys) { const r = await picture(sales, k); expect(r.body.ok, r.body.error).toBe(true); names.push(String(r.body.data!.picture)); }
  expect((await picture(sales, keys[0]!)).body.data, 'sent again: the first answer').toEqual({ picture: names[0] });
  expect((await picture(null, randomUUID())).status, 'nobody is signed in').toBe(401);
  expect((await picture(sales, randomUUID(), new TextEncoder().encode('<svg onload=alert(1)>'))).status, 'not a picture').toBe(422);
  const words = { happened: 'Three pictures of the page that stayed empty this morning.', severity: 'annoying' }, once = randomUUID();
  const other = await send(admin, 'report', randomUUID(), JSON.stringify({ ...words, pictures: names }));
  expect([other.body.ok, other.body.error], "a colleague cannot use somebody else's pictures").toEqual([false, 'A picture is no longer here. Take it off, choose it again and send the report.']);
  for (const again of [1, 2]) { const r = await send(sales, 'report', once, JSON.stringify({ ...words, pictures: names })); expect(r.body.ok, `${again}: ${r.body.error}`).toBe(true); }
  expect(sql(`select count(*) || ' ' || max(jsonb_array_length(to_jsonb(screenshots))) from app.bug_report where happened = '${words.happened}'`), 'two sends are one report with its three pictures').toBe('1 3');
  expect(((await api('GET', '/session', sales)).body.data as { staff?: string }).staff).toBe(sql(`select reporter_id from app.bug_report where happened = '${words.happened}'`));
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
  const doc = { title: 'Phone upload', kind: sql(`select kind from app.company_document limit 1`) || 'other', notes: '', note: '' };
  expect((await upload('/admin/company-documents', 'company_document_upload', doc, ['file', 'a.pdf', 'application/pdf', Buffer.from('not a pdf')], admin)).body.ok).toBe(false);
  const up = await upload('/admin/company-documents', 'company_document_upload', doc, ['file', 'a.pdf', 'application/pdf', pdf], admin);
  expect(up.body.ok, up.body.error).toBe(true);
  const docPath = `/admin/company-documents/${sql(`select id from app.company_document where title = 'Phone upload'`)}`;
  const down = (await submit(docPath, 'file', {}, admin)).file as { url: string; mime: string };
  const got = await fetch(new URL(down.url, base()));
  expect([got.status, down.mime, (await got.text()).slice(0, 5)]).toEqual([200, 'application/pdf', '%PDF-']);

  // the client accepts, signs, pays the deposit (the test wallet) and signs in with the emailed link
  const proposal = `/proposal/${sql(`select link_token from app.proposal where enquiry_id = '${enq}' and status = 'sent'`)}`;
  const signed = await submit(proposal, 'sign', { signed_name: 'Uma Example', terms: true, consent: true });
  expect((await api('GET', '/session', String(signed.token))).body.data, 'signing the proposal signs the client in').toEqual({ roles: ['client'] });
  const pay = String((await submit(proposal, 'pay', {})).to);
  expect(pay).toMatch(/^\/pay\//);
  const coin = inside((await open(pay)).blocks).flatMap((b) => (b.t === 'button' && b.act?.act === 'coin' ? [b.act] : []));
  expect(coin.length, 'the payment screen offers a coin').toBeGreaterThan(0);
  expect((await api('POST', `/v${pay}?act=coin`, null, coin[0]!.params)).body.ok).toBe(true);
  const quoted = await open(pay);
  expect(inside(quoted.blocks).some((b) => b.t === 'qr'), 'the address as a QR code').toBe(true);
  for (const step of ['send', 'confirm']) await submit(pay, 'test', {}, null, { step });
  expect(sql(`select p.status from app.project p join app.proposal pr on pr.id = p.proposal_id where pr.enquiry_id = '${enq}'`)).toBe('deposit_paid');
  const project = sql(`select p.id from app.project p join app.proposal pr on pr.id = p.proposal_id where pr.enquiry_id = '${enq}'`);

  expect((await api('POST', '/auth/link', null, { email })).body.error).toBeUndefined();
  const link = /[A-Za-z0-9_-]{43}/.exec(sql(`select data::text from app.email_job where to_address = '${email}' and data::text ~ '[A-Za-z0-9_-]{43}' order by created_at desc limit 1`))![0];
  const client = ((await api('POST', '/auth/exchange', null, { token: link })).body.data as { token: string } | undefined)?.token;
  expect(client, 'the emailed link signs the client in').toBeTruthy();
  await submit(`/account/projects/${project}`, 'message', { body: 'Looking forward to it.' }, client);
  await api('POST', '/v/investor/sign-in?act=send', null, { email: 'ivo@example.test' });
  const ivo = /\/investor\/in\/([A-Za-z0-9_-]{43})/.exec(sql(`select body_text from app.notification_outbox where to_address = 'ivo@example.test' and body_text ~ '/investor/in/' order by created_at desc limit 1`))![1];
  const investor = ((await api('POST', `/v/investor/in/${ivo}?act=exchange`, null, {})).body.data as { token: string } | undefined)?.token;
  expect(investor, 'the emailed link signs the investor in').toBeTruthy();

  // pages that need content first: a chain we deliver on (its service, cost and comparison pages) and a published note
  await submit('/admin/seo/pages', 'seo_chain_save', { delivers: true }, admin, { slug: 'base' });
  await submit('/admin/seo/pages', 'seo_chain_save', { delivers: true }, admin, { slug: 'solana' });
  sql(`insert into app.note_post (slug, title, description, body_md, topic_id, persona_id, status, source, published_at) values ('test-note', 'A note for the walk', 'A note that exists only in the test database.', repeat('A short sentence. ', 80), 'enquiry-to-sow', 'desk', 'published', 'seed', now()) on conflict do nothing`);

  // a results report, a case study the client approved and a published review
  const reports = `/staff/projects/${project}/reports`;
  sql(`update app.project set status = 'live' where id = '${project}'`);
  await submit(reports, 'report_save', { summary: 'A steady first week.', next_steps: 'Two calls next week.', fig_label_0: 'Community members', fig_value_0: '1250', fig_unit_0: 'members', fig_source_0: 'Community dashboard' }, admin);
  await submit(reports, 'report_publish', {}, admin, { id: sql(`select id from app.project_report where project_id = '${project}'`) });
  sql(`update app.project set status = 'delivered', delivered_at = now() where id = '${project}'`);
  await submit('/staff/case-studies', 'case_start', {}, admin, { project_id: project });
  const story = `/staff/case-studies/${sql(`select id from app.case_study where project_id = '${project}'`)}`;
  const shown = inside((await open(story, admin)).blocks).flatMap((b) => b.t === 'form' ? b.fields as Field[] : []).find((f) => f.id.startsWith('fig:'))!;
  await submit(story, 'case_save', { title: 'A community before the launch', challenge: 'The team had a product and no community to tell about it yet.', work: 'We ran a weekly plan of calls, answers and events with the team.', [shown.id]: true }, admin);
  await submit(story, 'case_send', {}, admin);
  const approve = `/approve/${sql(`select link_token from app.case_study where project_id = '${project}'`)}`;
  sql(`select app.case_answer(token_sha256, app.case_view(token_sha256) || '{"do":"approve","show_name":false}', 'walk') from app.case_study where project_id = '${project}'`);
  const least = sql(`select value from app.setting where key = 'reviews.minimum_to_show'`);
  sql(`with d as (insert into app.sign_doc (title, desk, file_key, file_sha256, bytes, pages, status, sent_key, sent_sha256, sent_at) select 'Terms for the walk', 'sales', k, h, 900, 1, 'sent', k, h, now() from (select 'sign/2026/01/' || gen_random_uuid() || '.pdf' k, repeat('a', 64) h) x returning id)
    insert into app.sign_doc_signer (doc_id, place, name, email) select id, 0, 'Gail Guest', 'gail@example.test' from d`);
  sql(`update app.setting set value = '1' where key = 'reviews.minimum_to_show'; insert into app.review (project_id, client_id, status, rating, body, received_at, token_sha256) select id, client_id, 'published', 5, 'They kept every date.', now(), repeat('9', 64) from app.project where id = '${project}'`);
  await submit(story, 'case_publish', {}, admin);

  // a sales person's own page, with a photo, on the site; the contact form opened from it gives them the lead
  const clearPages = () => sql(`delete from app.personal_page where handle = 'sam-phone' or subject = (select owner_id from app.lead where email = '${email}')`);
  clearPages();
  await submit('/staff/my-page', 'page_save', { name: 'Sam Example', handle: 'sam-phone', headline: 'Launch plans', bio: 'I plan launches with small teams.', 'svc:community-growth': true }, sales);
  const photo = await upload('/staff/my-page', 'photo', {}, ['file', 'me.png', 'image/png', png], sales);
  expect(photo.body.ok, photo.body.error).toBe(true);
  const preview = inside((await open('/staff/my-page', sales)).blocks).find((b) => b.t === 'image');
  expect((await fetch(new URL(preview?.t === 'image' ? preview.src : '', base()))).status, 'the photo opens before the page is published').toBe(200);
  await submit('/staff/my-page', 'page_publish', {}, sales);
  const ask = (await api('POST', '/v/contact?act=check', null, {})).body.data as { question: string; bits: number };
  const solved = await solve(ask.question, ask.bits);
  await new Promise((r) => setTimeout(r, 2200));
  await submit('/contact?page=sam-phone', 'send', { ...enquiry, email: `page-${email}` }, null, { install, question: ask.question, answer: solved });
  expect(sql(`select source || ' ' || (owner_id = (select subject from app.personal_page where handle = 'sam-phone')) from app.lead where email = 'page-${email}'`)).toBe('page:sam-phone true');

  // the inbox (0154): a message on the project waits, and is answered in the app with the website's own action
  sql(`insert into app.project_message (project_id, author, body) values ('${project}', 'client', 'Inbox from the app?')`);
  const thread = await open(`/staff/inbox?c=text:${project}`, admin);
  expect(JSON.stringify(thread.blocks)).toContain('Inbox from the app?');
  await submit(`/staff/inbox?c=text:${project}`, 'answer', { by: 'text', body: 'Yes, in the app.' }, admin);
  expect(sql(`select count(*) from app.project_message where project_id = '${project}' and author = 'staff' and body = 'Yes, in the app.'`)).toBe('1');

  // the walk: from what each portal opens with, through every link
  const site = (p: string) => !/^\/(staff|admin|account|investor)(\/|$|\?)/.test(p), area = (a: string) => (p: string) => new RegExp(`^/${a}(/|$|\\?)`).test(p);
  const roles: Array<[string, string | null, string[], (p: string) => boolean]> = [
    ['visitor', null, ['/', '/more', '/p/sam-phone', '/services', '/contact', '/crypto', '/crypto-list/a', '/in', '/notes', '/services/token-launch-strategy/base', '/cost/token-launch-strategy/base', '/compare/chains/base-vs-solana/token-launch-strategy', '/compare/in-house-vs-agency/token-launch-strategy/base', '/search?q=launch', '/investor/sign-in', '/account/delete', '/unsubscribe', '/review/not-a-link', '/tools', '/playbooks', '/compare', '/services/kol-influencer-distribution', '/case-studies', '/reviews', approve, proposal, pay, `/my-request/${sql(`select data->>'token' from app.email_job where code = 'enquiry_received' and to_address = '${email}' limit 1`)}`], site],
    ['client', client!, ['/account', `/account/projects/${project}`, '/account/updates', '/account/rewards', '/account/profile'], area('account')],
    ['investor', investor!, ['/investor', '/investor/documents', '/investor/updates'], area('investor')],
    ['admin', admin, ['/staff', '/staff/messages', ...[...src('src/portals/admin.ts').matchAll(/'(\/admin[^']*)'\)/g)].map((m) => m[1]!)], (p) => area('staff')(p) || area('admin')(p)],
    ['sales', sales, ['/staff'], area('staff')],
    ['delivery', await staffToken(page, 'delivery'), ['/staff'], area('staff')],
    ['finance', await staffToken(page, 'finance'), ['/staff'], area('staff')]
  ];
  // the pages behind the app's own tabs and menu, for the role that sees them
  const walks: Array<[string, string | null, Walk]> = [];
  for (const [role, token, starts, allowed] of roles) {
    const menu = ['admin', 'sales', 'delivery', 'finance'].includes(role) ? navFor(role).map(([, to]) => to) : [];
    const w = await walk([...new Set([...starts, ...menu])], token, allowed);
    walks.push([role, token, w]);
    console.log(`${role}: ${w.pages.size} pages, ${w.acts.size} actions`);
  }
  // the server's own list of pages (its view() lines): each kind was opened by somebody
  const opened = walks.flatMap(([, , w]) => [...w.pages.keys()].map((p) => p.split('?')[0]!));
  const served = ['staff', 'admin', 'account', 'site'].flatMap((f) => [...readFileSync(new URL(`../../src/server/mobile-views/${f}.ts`, import.meta.url), 'utf8').matchAll(/^(?:view\(\{ route: |staff\(|plainView(?:<[^(]*>)?\(|charted\(|pub\()'([^']+)'/gm)].map((m) => m[1]!));
  expect(served.length).toBeGreaterThan(80);
  const problems = walks.flatMap(([role, , w]) => w.problems.map((p) => `${role} ${p}`));
  problems.push(...served.filter((r) => r !== '/investor/in/:token' && !opened.some((p) => matches(r, p))).map((r) => `nobody reached ${r}`));
  for (const [role, token, w] of walks) problems.push(...(await actionsAnswer(w, token)).map((p) => `${role} action ${p}`));
  expect(problems).toEqual([]);
  // the next test starts with nothing published
  clearPages();
  sql(`delete from app.review where project_id = '${project}'; update app.setting set value = '${least}' where key = 'reviews.minimum_to_show'`);
  expect(sql(`select status from app.case_study where project_id = '${project}'`), 'the walk pressed "Take it off the site"').not.toBe('published');

  // the wrong person gets a page that says so, never the data
  for (const [path, token, status] of [['/admin/settings', sales, 403], ['/staff', null, 401], [`/account/projects/${project}`, investor!, 401], ['/investor', client!, 401], ['/staff', client!, 401]] as const) {
    const r = await api('GET', `/v${path}`, token);
    expect(r.status, path).toBe(status);
    expect((r.body as unknown as { doc?: Doc }).doc?.blocks.length, `${path} answers a page`).toBeGreaterThan(0);
  }
  expect((await api('POST', '/v/admin/settings?act=setting_set', sales, {})).status).toBe(403);
});
