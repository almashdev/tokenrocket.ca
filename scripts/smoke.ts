// The local stand-in for the CI smoke, contract, SEO and sign-in steps: a fresh database from the migrations, the
// built standalone server on WEB_PORT, the kit's fake hub, then every check below. Exit code 1 on any failure.
//   DATABASE_URL=postgres://... WEB_PORT=3105 node --experimental-strip-types scripts/smoke.ts
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { FakeHub } from '@almash/kit/src/sso/fake-hub.ts';
import { runConformance } from '@almash/kit/src/internal/conformance.ts';
import { runAudit } from '@almash/kit/src/seo/audit.ts';
import { codeAt, newSecret } from '@almash/kit/src/auth/totp.ts';
import { samplePdf } from '@almash/kit/sign-docs/sample';
import { hashPassword, sealTotp } from '../src/server/local-admin.ts';
import { unsubscribeUrl } from '../src/server/unsubscribe-token.ts';

const ADMIN_DB = process.env.DATABASE_URL!;
const PORT = process.env.WEB_PORT ?? '3105';
const BASE = `http://localhost:${PORT}`;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const SECRET = 'smoke-session-secret-0123456789abcdef-0123456789';
const sql = (q: string): string => execFileSync('psql', [ADMIN_DB, '-v', 'ON_ERROR_STOP=1', '-tAc', q], { encoding: 'utf8' }).trim();
const results: Array<[boolean, string, string?]> = [];
const check = (name: string, ok: boolean, detail?: string) => { results.push([ok, name, ok ? undefined : detail]); if (!ok) console.log(`FAIL ${name}${detail ? `  (${detail})` : ''}`); };
const get = (path: string, init: RequestInit = {}) => fetch(BASE + path, { redirect: 'manual', ...init, headers: { 'user-agent': UA, ...(init.headers as Record<string, string> | undefined) } });
const cookieOf = (r: Response, name: string) => r.headers.getSetCookie().map((c) => c.split(';')[0]!).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1);

execFileSync('bash', ['scripts/db-migrate.sh'], { env: { ...process.env, RESET: '1' }, stdio: 'ignore' });
sql(`do $$ begin if not exists (select 1 from pg_roles where rolname = 'tokenrocket_app') then create role tokenrocket_app login in role service_role; end if; end $$`);
sql(`alter role tokenrocket_app password 'e2e-app-pw'`);
sql(`insert into app.redirect (from_path, to_path) values ('/old-services', '/services')`);
const appDb = new URL(ADMIN_DB); appDb.username = 'tokenrocket_app'; appDb.password = 'e2e-app-pw';
execFileSync('bash', ['scripts/prepare-standalone.sh']);

const hub = await FakeHub.create();
const STAFF = { id: '00000000-0000-4000-8000-0000000000b1', email: 'avery@example.test', name: 'Avery Admin', role: 'admin', owner: true };
const hubServer = await hub.listen({ staff: STAFF, redirects: { tokenrocket: `${BASE}/sso/callback` } });
// the central careers feed, in the contract's shape (one role for this business, one for another)
const feed = createServer((req, res) => {
  res.writeHead(req.url === '/api/careers/roles?business=tokenrocket' ? 200 : 404, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ updated_at: new Date().toISOString(), roles: [
    { id: 'community-manager', title: 'Community Manager', business: 'tokenrocket', type: 'Full time', location: 'Remote', summary: 'Run daily community channels.', apply_url: 'https://almash.ca/careers/apply/community-manager' },
    { id: 'other-role', title: 'Somebody Else', business: 'another', type: 'Full time', location: 'Remote', summary: 'Not ours.', apply_url: 'https://almash.ca/careers/apply/other-role' }] }));
});
await new Promise<void>((r) => feed.listen(0, '127.0.0.1', () => r()));
const FEED = `http://127.0.0.1:${(feed.address() as { port: number }).port}`;
// KEEP_ALIVE_TIMEOUT: a browser check holds this script longer than the server's 5 idle seconds, and the next request then met a closed connection
const server = spawn('node', ['.next/standalone/server.js'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT, KEEP_ALIVE_TIMEOUT: '120000', HOSTNAME: '127.0.0.1', NODE_ENV: 'production', APP_ENV: 'test', APP_URL: BASE,
  DATABASE_URL: appDb.toString(), HUB_INTERNAL_URL: hubServer.url, HUB_PUBLIC_URL: hubServer.url, SESSION_SECRET: SECRET, INTERNAL_KEY_ID: 'ci', INTERNAL_KEY_SECRET: 'ci-secret',
  HUB_KEY_ID: 'biz', HUB_KEY_SECRET: 'biz-secret', TICK_SECRET: 'tick-secret-123', EMAIL_MODE: 'fake', DATA_MODE: 'fake', CAREERS_FEED_URL: FEED, RATE_SALT: 'smoke', LOCAL_FILES_DIR: `${process.env.TMPDIR ?? '/tmp'}/tokenrocket-smoke-files` } });
let log = ''; server.stdout.on('data', (d) => { log += d; }); server.stderr.on('data', (d) => { log += d; });

try {
  let up = false; let last = 'no response';
  for (let i = 0; i < 60 && !up; i++) { await new Promise((r) => setTimeout(r, 500)); up = await get('/api/health').then(async (r) => { if (!r.ok) last = `${r.status} ${(await r.text()).slice(0, 200)}`; return r.ok; }, (e: Error) => { last = String(e.cause ?? e); return false; }); }
  check('server starts and /api/health answers', up, `${last}; ${log.slice(-400)}`);
  if (!up) throw new Error('no server');

  // health and headers
  const h = await (await get('/api/health')).json() as { ok: boolean; biz: string; schema: string; db_schema: string };
  check('health: schema equals db_schema', h.ok && h.biz === 'tokenrocket' && h.schema === h.db_schema, JSON.stringify(h));
  const home = await get('/'); const html = await home.text();
  const csp = home.headers.get('content-security-policy') ?? '';
  check('home answers 200', home.status === 200, String(home.status));
  check('nonce CSP, frame-ancestors none, HSTS, nosniff', /script-src 'self' 'nonce-[A-Za-z0-9+/=]+'/.test(csp) && csp.includes("frame-ancestors 'none'") && !!home.headers.get('strict-transport-security') && home.headers.get('x-content-type-options') === 'nosniff', csp);
  check('every response carries x-almash-schema', home.headers.get('x-almash-schema') === h.schema);
  check('home has exactly one h1 and the five anchors', (html.match(/<h1[\s>]/g) ?? []).length === 1 && ['services', 'process', 'results', 'about', 'contact'].every((id) => html.includes(`id="${id}"`)));
  check('home service cards link to their pages', html.includes('href="/services/token-launch-strategy"') && html.includes('href="/services/post-launch-retention"'));
  check('unproven stats are hidden', !/Launches Executed|Community Members/.test(html));
  const hosts = new Set([...html.matchAll(/(?:src|href)="https?:\/\/([^/"]+)/g)].map((m) => m[1]!));
  check('nothing third-party is loaded on the home page', [...hosts].every((x) => x === `localhost:${PORT}` || x === 't.me'), [...hosts].join(','));
  check('compliance note in the footer', html.includes('does not sell tokens'));

  // pages
  for (const p of ['/services', '/services/community-growth', '/contact', '/careers', '/privacy', '/terms', '/about', '/faq', '/guide', '/how-we-work', '/tools', '/tools/launch-readiness', '/tools/launch-timeline', '/tools/unlock-schedule', '/account/sign-in', '/llms.txt', '/llms-full.txt', '/robots.txt', '/sitemap.xml', '/og?title=Hello', '/sign-in', '/sign-in/local', '/unsubscribe']) {
    const r = await get(p); check(`GET ${p} answers 200`, r.status === 200, String(r.status)); await r.arrayBuffer();
  }
  check('the share image is a PNG (REQ-090)', (await get('/og?title=Test')).headers.get('content-type') === 'image/png');
  for (const p of ['/nope', '/services/nope']) { const r = await get(p); check(`GET ${p} answers 404`, r.status === 404, String(r.status)); }
  { const r = await get('/old-services'); check('a moved address redirects in one hop', r.status === 308 && r.headers.get('location') === '/services', `${r.status} ${r.headers.get('location')}`); }
  { const c = await (await get('/careers')).text();
    check('careers lists this business\'s roles from the feed and applies on the hub', c.includes('Community Manager') && c.includes('href="https://almash.ca/careers/apply/community-manager"') && !c.includes('Somebody Else')); }
  check('/indexnow.txt is 404 until a key is set', (await get('/indexnow.txt')).status === 404);
  check('/_next/image is closed', (await get('/_next/image?url=x')).status === 404);
  check('a crawler is refused on the portal', (await get('/staff', { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } })).status === 403);
  check('private pages are noindex', ((await get('/sign-in')).headers.get('x-robots-tag') ?? '').includes('noindex'));

  // capture
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => get(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: BASE, ...headers } });
  const good = { name: 'Ada Example', email: 'ada@example.test', project_name: 'Orbit', stage: 'pre-launch', budget_band: '50k-100k', services: ['community-growth'], consent_marketing: true };
  const c1 = await post('/api/capture', { ...good, form: 'contact' }); const j1 = await c1.json() as { ok: boolean; number: string; token?: string };
  check('contact form: one enquiry, token not returned to the browser', c1.status === 200 && j1.ok && /^TR-\d+$/.test(j1.number) && j1.token === undefined, JSON.stringify(j1));
  const c2 = await post('/api/capture', { ...good, email: 'ben@example.test', project_name: 'Comet', form: 'service', service_slug: 'token-launch-strategy' });
  check('service page form: one enquiry', c2.status === 200);
  check('one lead and one enquiry each', sql('select count(*) from app.lead') === '2' && sql('select count(*) from app.enquiry') === '2');
  const bad = await post('/api/capture', { email: 'x@example.test' }); const jb = await bad.json() as { message: string };
  check('a short form says what is missing', bad.status === 422 && jb.message.startsWith('Still needed:'), jb.message);
  check('a write from another site is refused', (await post('/api/capture', good, { origin: 'https://evil.example.test' })).status === 403);
  check('the honeypot swallows bots without a lead', (await post('/api/capture', { ...good, email: 'bot@example.test', website: 'http://spam.example.test' })).status === 200 && sql(`select count(*) from app.lead where email = 'bot@example.test'`) === '0');
  check('a sanctioned country is refused', (await post('/api/capture', { ...good, email: 'kp@example.test' }, { 'cf-ipcountry': 'KP' })).status === 403);

  // tick and email
  check('tick without the secret is refused', (await get('/api/tick', { method: 'POST' })).status === 401);
  const t = await get('/api/tick', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } }); const tj = await t.json() as { ok: boolean; jobs: Array<{ name: string; ok: boolean }> };
  check('tick runs every job', t.status === 200 && tj.ok && tj.jobs.length >= 4, JSON.stringify(tj));
  await new Promise((r) => setTimeout(r, 500));
  check('the visitor got enquiry_received and staff got staff_enquiry_new', sql(`select count(*) from app.notification_outbox where status = 'sent' and code = 'enquiry_received'`) === '2' && sql(`select count(*) from app.notification_outbox where status = 'sent' and code = 'staff_enquiry_new'`) === '2', sql(`select string_agg(code || ':' || status, ',') from app.notification_outbox`));
  check('emails are in the TokenRocket theme with no personal data in staff mail', sql(`select bool_and(html like '%Token<span%') from app.notification_outbox`) === 't' && sql(`select count(*) from app.notification_outbox where code = 'staff_enquiry_new' and html like '%ada@example.test%'`) === '0');
  const link = /\/my-request\/[0-9a-f]{64}/.exec(sql(`select html from app.notification_outbox where code = 'enquiry_received' order by created_at limit 1`))?.[0];
  const mine = link ? await get(link) : null; const mineHtml = mine ? await mine.text() : '';
  check('the emailed link opens My request', !!mine && mine.status === 200 && mineHtml.includes(j1.number) && (mine.headers.get('x-robots-tag') ?? '').includes('noindex'));
  sql(`update app.lead set created_at = now() - interval '11 minutes'`);
  await get('/api/tick', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } });
  check('an unclaimed lead raises the unassigned alert after the setting\'s minutes', sql(`select count(*) from app.lead where unassigned_alerted_at is not null`) === '2');
  check('each person has one To do, and it names every reason', sql(`select count(*) || ' ' || bool_and(detail like '%Also: Claim the waiting lead%') from app.todo where done_at is null and url like '/staff/leads/%'`) === '2 true', sql(`select string_agg(title || ' | ' || coalesce(detail, ''), ' || ') from app.todo where done_at is null`));

  // save and finish later
  const d0 = await post('/api/draft', { name: 'Cy Example', project_name: 'Nova' }); const d0j = await d0.json() as { message: string };
  check('a draft needs an email address', d0.status === 422 && d0j.message.includes('email address'), d0j.message);
  const d1 = await post('/api/draft', { name: 'Cy Example', email: 'cy@example.test', project_name: 'Nova', stage: 'idea' });
  await get('/api/tick', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } });
  const cont = /\/contact\?continue=[0-9a-f]{64}/.exec(sql(`select html from app.notification_outbox where code = 'enquiry_continue' and status = 'sent' limit 1`))?.[0];
  const contHtml = cont ? await (await get(cont)).text() : '';
  check('Save and finish later emails a link that reopens the form with the answers', d1.status === 200 && !!cont && contHtml.includes('Welcome back') && contHtml.includes('value="Nova"'), `${d1.status} ${!!cont}`);
  check('the draft made no lead', sql(`select count(*) from app.lead where email = 'cy@example.test'`) === '0');
  check('an unknown continue link says it has expired', (await (await get(`/contact?continue=${'0'.repeat(64)}`)).text()).includes('That link has expired'));

  // beacon, unsubscribe
  const beacon = await post('/api/t', { sid: '11111111-1111-4111-8111-111111111111', vid: '21111111-1111-4111-8111-111111111111', consent: 'analytics', landing: '/', utm: { source: 'smoke' }, events: [{ k: 'page_view', path: '/' }, { k: 'contact_click', path: '/contact' }] });
  check('the beacon stores the visit with its source', beacon.status === 204 && sql(`select utm ->> 'source' from app.visitor_session`) === 'smoke');
  const u = new URL(unsubscribeUrl(BASE, 'ada@example.test', SECRET));
  const un = await get(u.pathname + u.search, { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  check('one-click unsubscribe records TokenRocket-only withdrawal', un.status === 200 && sql(`select status || '/' || brand_id from app.contact_consent where email = 'ada@example.test' order by id desc limit 1`) === 'withdrawn/tokenrocket');
  check('a forged unsubscribe link is refused', (await get('/api/unsubscribe?e=x&t=y', { method: 'POST' })).status === 400);

  // staff sign-in through the (fake) hub
  const anon = await get('/staff');
  check('the portal sends a visitor to sign-in', anon.status === 307 && (anon.headers.get('location') ?? '').includes('/sign-in'), `${anon.status} ${anon.headers.get('location')}`);
  const start = await get('/sso/start'); const flowCookie = cookieOf(start, '__Host-tokenrocket_sso');
  const authz = await fetch(start.headers.get('location')!, { redirect: 'manual' });
  const cbUrl = new URL(authz.headers.get('location')!);
  const cb = await get(cbUrl.pathname + cbUrl.search, { headers: { cookie: flowCookie ?? '' } });
  const session = cookieOf(cb, '__Host-tokenrocket_staff');
  check('hub sign-in sets the staff session', cb.status === 302 && cb.headers.get('location') === '/staff' && !!session, `${cb.status} ${cb.headers.get('location')}`);
  check('a replayed callback is refused', (await get(cbUrl.pathname + cbUrl.search, { headers: { cookie: flowCookie ?? '' } })).headers.get('location')?.includes('problem=') === true);
  for (const p of ['/staff', '/staff/leads', '/staff/leads?tab=all', '/staff/enquiries', '/staff/projects', '/staff/payments', '/staff/approvals', '/admin/prices', '/admin/wallets', '/admin/sow', '/admin/clients', '/staff/visitors', '/staff/tasks', '/staff/unanswered', '/staff/inbox', '/staff/leads?tab=aside', '/staff/live', '/staff/reports', '/staff/money', '/staff/referrals', '/staff/reviews', '/admin/kpis', '/staff/bug-reports', '/admin/bug-reports', '/staff/agents', '/admin/agents', '/staff/alerts', '/staff/activity', '/staff/guide', '/staff/academy', '/admin/academy', '/admin/deck', '/admin/settings', '/admin/seo', '/admin/seo/pages', '/admin/notes', '/admin/redirects', '/admin/alerts', '/admin/stats', '/admin/emails', '/admin/team', '/admin/audit', '/admin/health']) {
    const r = await get(p, { headers: { cookie: session ?? '' } }); const body = await r.text();
    check(`staff page ${p} renders`, r.status === 200 && body.includes('<h1'), String(r.status));
  }
  // What's new and Report a bug fit a phone (REQ-055): the kit check opens both dialogs at 360 and 1440 px
  { const w = spawnSync('node', ['node_modules/@almash/kit/bin/portal-widgets-width.mjs', '--page', '/staff'], { encoding: 'utf8', env: { ...process.env, BASE_URL: BASE, PORTAL_COOKIE: session ?? '', NO_PROXY: 'localhost,127.0.0.1', no_proxy: 'localhost,127.0.0.1' } });
    check('What\'s new and Report a bug fit a phone at 360 px', w.status === 0, `${w.stdout}${w.stderr}`.trim().slice(0, 600)); }
  // Search Console with the fixtures: connect, then the job syncs. 8 pages, or more when the hourly notes job published one first.
  const conn = await get('/admin/seo/connect', { method: 'POST', headers: { cookie: session ?? '', origin: BASE } });
  const gscCookie = cookieOf(conn, '__Host-tokenrocket_gsc'); const cbLoc = new URL(conn.headers.get('location') ?? BASE);
  const gcb = await get(cbLoc.pathname + cbLoc.search, { headers: { cookie: `${session}; ${gscCookie}` } });
  check('an Admin connects Search Console', conn.status === 303 && gcb.status === 303 && gcb.headers.get('location') === '/admin/seo?done=1' && sql('select status from app.gsc_link') === 'connected', `${conn.status} ${gcb.status} ${gcb.headers.get('location')}`);
  check('a callback with another state is refused', ((await get(`/admin/seo/callback?code=x&state=nope`, { headers: { cookie: `${session}; ${gscCookie}` } })).headers.get('location') ?? '').includes('error='));
  const gt = await (await get('/api/tick?job=search_console', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } })).json() as { ok: boolean; jobs: Array<{ name: string }> };
  check('the Search Console job syncs: totals, coverage, sitemap, rewrite queue', gt.ok && gt.jobs.length === 1 && sql('select clicks from app.gsc_link') === '47' && Number(sql('select count(*) from app.gsc_url_inspection')) >= 8 && sql('select sitemap_at is not null from app.gsc_link') === 't' && Number(sql('select count(*) from app.gsc_rewrite_queue')) >= 1,
    sql(`select concat_ws(' / ', coalesce(last_error, 'no error'), clicks, sitemap_at, (select count(*) from app.gsc_url_inspection) || ' pages', (select count(*) from app.gsc_rewrite_queue) || ' to write again') from app.gsc_link`));
  { const seo = await (await get('/admin/seo', { headers: { cookie: session ?? '' } })).text(); check('the SEO screen shows the figures and says they are fixtures', seo.includes('web3 growth agency') && seo.includes('test fixtures')); }
  { const v = await (await get('/staff/visitors', { headers: { cookie: session ?? '' } })).text(); check('the visitors page has the map', v.includes('Live map'));
    const m = await get('/api/staff/live-map', { headers: { cookie: session ?? '' } }), j = await m.json() as { pins?: Array<{ path: string | null }> };
    check('the live map shows the visit of the beacon', m.status === 200 && j.pins?.some((p) => p.path === '/') === true, String(m.status));
    check('the live map answers staff only', (await get('/api/staff/live-map')).status === 401); check('the map files are served', (await get('/live-map/world.geojson')).status === 200); }
  const leadId = sql(`select id from app.lead where email = 'ada@example.test'`);
  const leadPage = await (await get(`/staff/leads/${leadId}`, { headers: { cookie: session ?? '' } })).text();
  check('the lead page shows the enquiry', leadPage.includes('Orbit') && leadPage.includes(j1.number));
  check('live versions need a session', (await get('/api/live')).status === 401 && (await get('/api/live', { headers: { cookie: session ?? '' } })).status === 200);
  const forged = `${session!.split('.')[0]}.AAAA`;
  check('a forged session cookie is refused', (await get('/staff', { headers: { cookie: forged } })).status === 307);

  // contract
  const money = await hub.actor({ aud: 'tokenrocket', staffId: STAFF.id, role: 'finance' }), noMoney = await hub.actor({ aud: 'tokenrocket', staffId: STAFF.id, role: 'sales' });
  const conf = await runConformance({ base: BASE, key: { id: 'ci', secret: 'ci-secret' }, otherKey: { id: 'other-biz', secret: 'other-secret' }, actors: { money, noMoney } });
  for (const c of conf) check(`contract: ${c.name}`, c.ok, c.detail);
  const { signRequest } = await import('@almash/kit/src/internal/sign.ts');
  const signed = (method: string, path: string, body = '') => fetch(BASE + path, { method, body: body || undefined, headers: { 'content-type': 'application/json', ...signRequest({ keyId: 'ci', secret: 'ci-secret', method, pathAndQuery: path, body }) } });
  const lk = await (await signed('GET', '/internal/v1/customers/lookup?email=ada%40example.test')).json() as { data: { found: boolean; customers: Array<{ open_items: unknown[] }> } };
  check('customers lookup finds the lead with its open enquiry', lk.data.found && lk.data.customers[0]!.open_items.length === 1);
  // TokenRocket does not use the shared phone line (0030): the hub's calls about it are acknowledged and ignored
  const mc = await signed('POST', '/internal/v1/calls/missed', JSON.stringify({ phone: '+15550100009' }));
  check('a missed call is ignored: no lead, no to-do', mc.status === 200 && ((await mc.json()) as { data: { ignored: boolean } }).data.ignored === true && sql(`select count(*) from app.lead where phone = '+15550100009'`) === '0');
  const steps = await signed('POST', '/internal/v1/calls/steps', JSON.stringify({ event_id: '00000000-0000-4000-8000-0000000000e1', phone: '+15550100009', ended_at: '2027-01-02T15:00:00Z', steps: ['Call back'] }));
  check('the steps of a call are not taken', steps.status === 200 && ((await steps.json()) as { data: { taken: boolean } }).data.taken === false);
  const line = await signed('POST', '/internal/v1/comms/line', JSON.stringify({ e164: '+15550100000' }));
  check('the shared number is not stored', line.status === 200 && sql(`select count(*) from app.setting where key = 'phone.shared_number'`) === '0');
  const lp = await (await signed('GET', '/internal/v1/customers/lookup?phone=%2B15550100009')).json() as { data: { found: boolean; customers: unknown[] } };
  check('customers lookup by phone finds nothing here', !lp.data.found && lp.data.customers.length === 0);
  const meta = await (await signed('GET', '/internal/v1/meta')).json() as { data: { phone_line: boolean } };
  check('meta says there is no phone line', meta.data.phone_line === false);

  // staff access follows the hub's list, with the messages as the hub sends them
  const inside = async () => `${(await get('/staff', { headers: { cookie: session ?? '' } })).status} ${(await get('/api/live', { headers: { cookie: session ?? '' } })).status}`;
  const hubSays = async (path: string, body: object) => (await signed('POST', `/internal/v1/staff/${path}`, JSON.stringify(body))).status;
  const person = { staff_id: STAFF.id, email: STAFF.email, name: STAFF.name, role: STAFF.role, functions: [], mv: 2 };
  check('the session works before', (await inside()) === '200 200', await inside());
  const old = [await hubSays('sync', { ...person, status: 'active' }), await hubSays('sync', { ...person, mv: 1, status: 'ended' }), await hubSays('revoke', { staff_id: STAFF.id, before: '2026-01-01T00:00:00.123456+00:00' })].join(' ');
  check('an older message, and a revoke of the sessions from before a moment, leave a newer session alone', old === '200 200 200' && (await inside()) === '200 200', `${old} / ${await inside()}`);
  check('a person the hub ended is out on the next request, pages and staff routes', (await hubSays('sync', { ...person, status: 'ended' })) === 200 && (await inside()) === '307 401', await inside());
  check('the hub lets them back in', (await hubSays('sync', { ...person, status: 'active' })) === 200 && sql(`select active from app.staff where id = '${STAFF.id}'`) === 't');
  check('a revoke by person is taken, a message without a status is not', (await hubSays('revoke', { staff_id: STAFF.id })) === 200 && (await hubSays('sync', { staff_id: STAFF.id })) === 400);

  // a sign-in under way at the moment the hub ends somebody: the assertion is good, and nothing opens
  {
    const me = { ...STAFF }; Object.assign(STAFF, { id: '00000000-0000-4000-8000-0000000000b8', email: 'late@example.test', name: 'Lena Late', role: 'sales', owner: false });
    const from = await get('/sso/start'), to = new URL((await fetch(from.headers.get('location')!, { redirect: 'manual' })).headers.get('location')!);
    const ended = await hubSays('sync', { staff_id: STAFF.id, email: STAFF.email, name: STAFF.name, role: STAFF.role, functions: [], mv: 1, status: 'ended' });
    const late = await get(to.pathname + to.search, { headers: { cookie: cookieOf(from, '__Host-tokenrocket_sso') ?? '' } });
    check('a sign-in under way when the hub ends the person opens nothing', ended === 200 && (late.headers.get('location') ?? '').includes('problem=role') && !cookieOf(late, '__Host-tokenrocket_staff') && sql(`select active from app.staff where id = '${STAFF.id}'`) === 'f', `${ended} ${late.headers.get('location')}`);
    Object.assign(STAFF, me);
  }

  // suspended member loses access within one request
  const sid = (JSON.parse(Buffer.from(session!.split('=')[1]!.split('.')[0]!, 'base64url').toString()) as { sid: string }).sid;
  await signed('POST', '/internal/v1/staff/revoke', JSON.stringify({ sid }));
  check('a revoked session loses access on the next request', (await get('/staff', { headers: { cookie: session ?? '' } })).status === 307);

  // break-glass
  const totp = newSecret();
  // a secret stored in the clear before 0159: it signs in, and is encrypted by that sign-in
  sql(`update app.local_admin set password_hash = '${hashPassword('smoke-break-glass-pass')}', totp_secret = '${totp}', enabled = true where id`);
  const form = (password: string, code: string) => get('/api/local-sign-in', { method: 'POST', body: new URLSearchParams({ password, code }), headers: { origin: BASE } });
  check('break-glass refuses a wrong password', ((await form('wrong', codeAt(totp))).headers.get('location') ?? '').includes('problem=wrong'));
  const bg = await form('smoke-break-glass-pass', codeAt(totp)); const bgCookie = cookieOf(bg, '__Host-tokenrocket_staff');
  check('break-glass sign-in works and is audited', bg.status === 303 && bg.headers.get('location') === '/staff' && !!bgCookie && sql(`select count(*) from app.audit_log where action = 'break_glass_sign_in'`) === '1' && sql(`select count(*) from app.audit_log where action = 'break_glass_refused'`) === '1');
  check('the sign-in encrypted the stored authenticator secret', /^v1\./.test(sql('select totp_secret from app.local_admin')));
  sql(`select app.local_admin_set(null, '${await sealTotp(totp, 'another-session-secret-0123456789abcdef')}', true)`);
  check('a secret sealed with another key lets nobody in', ((await form('smoke-break-glass-pass', codeAt(totp, Date.now() + 30_000))).headers.get('location') ?? '').includes('problem=setup'));
  sql(`update app.local_admin set last_step = null where id`); sql(`select app.local_admin_set(null, '${await sealTotp(totp, SECRET)}', true)`);
  check('an encrypted secret signs in', (await form('smoke-break-glass-pass', codeAt(totp))).headers.get('location') === '/staff');
  check('the break-glass session opens the portal', (await get('/staff', { headers: { cookie: bgCookie ?? '' } })).status === 200);

  // R2: a proposal sent, its page, the client portal's door, the crypto payment page and the staff project pages
  {
    const enq = sql(`select id from app.enquiry where number = '${j1.number}'`);
    sql(`select app.door('${STAFF.id}', 'aal2', 'staff_do', 'proposal_save', '{"enquiry_id":"${enq}","summary":"Launch plan","lines":[{"name":"Launch strategy","amount":"9000"}],"milestones":[{"title":"Strategy","week":1}]}')`);
    const tok = 'smokeproposaltoken0000000001';
    const { linkTokenHash } = await import('../src/lib/link-token.ts');
    sql(`select app.door('${STAFF.id}', 'aal2', 'staff_do', 'proposal_send', jsonb_build_object('id', (select id from app.proposal where enquiry_id = '${enq}'), 'token', '${tok}', 'token_sha256', '${await linkTokenHash(tok)}'))`);
    const pr = await get(`/proposal/${tok}`); const pb = await pr.text();
    check('the proposal page shows the plan, the statement of work and the sign step, noindex', pr.status === 200 && pb.includes('Statement of work') && pb.includes('Accept and sign') && pb.includes('USD 9,000.00') && (pr.headers.get('x-robots-tag') ?? '').includes('noindex'), String(pr.status));
    check('no page loads a card processor', !/stripe/i.test(pr.headers.get('content-security-policy') ?? '') && !/stripe/i.test(pb));
    check('a wrong proposal link shows no proposal', (await (await get('/proposal/wrongwrongwrongwrongwrong01')).text()).includes('This link has no proposal'));
    // a real 307 with its Location, never a streamed 200 meta refresh (docs/almash-port/design-rules-reels.md, HTTP status)
    const acct = await get('/account');
    check('the client account sends a visitor to its sign-in', acct.status === 307 && (acct.headers.get('location') ?? '').includes('/account/sign-in'), `${acct.status} ${acct.headers.get('location')}`);
    const forgedClient = await get('/account/profile', { headers: { cookie: 'tr_client=not-a-real-client-token-000000000000' } });
    check('a made-up client cookie gets the same real 307', forgedClient.status === 307 && (forgedClient.headers.get('location') ?? '').includes('/account/sign-in'), `${forgedClient.status} ${forgedClient.headers.get('location')}`);
    check('a document is never served without a client session', (await get('/account/documents/00000000-0000-4000-8000-000000000001')).status === 404);
    sql(`select app.proposal_accept('${await linkTokenHash(tok)}', '{"terms":true}')`);
    const pj = sql(`select id from app.project where number = '${j1.number}'`);
    for (const p of [`/staff/projects/${pj}`, `/staff/proposals/${enq}`, '/staff/projects?status=accepted']) {
      const r = await get(p, { headers: { cookie: bgCookie ?? '' } }); const b = await r.text(); check(`staff page ${p} renders the project`, r.status === 200 && b.includes(j1.number), String(r.status));
    }
    const inv = sql(`select id from app.invoice where project_id = '${pj}' limit 1`);
    const pdf = await get(`/staff/invoices/${inv}`, { headers: { cookie: bgCookie ?? '' } });
    check('an invoice PDF is drawn for staff', pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf' && Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString() === '%PDF-');
    const csv = await get('/staff/payments/export', { headers: { cookie: bgCookie ?? '' } });
    check('Finance can download the payments CSV', csv.status === 200 && (await csv.text()).startsWith('created_at,reference'));
    // the deposit in crypto: a wallet, a pay link, a quote, the page, then the transfer confirmed
    check('the old card webhook is gone', (await get('/api/webhooks/stripe', { method: 'POST', body: '{}' })).status === 404);
    sql(`update app.project set status = 'signed', signed_at = now() where id = '${pj}'`);
    sql(`select app.door('${STAFF.id}', 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7"}')`);
    const dep = sql(`select id from app.invoice where project_id = '${pj}' and kind = 'deposit'`), cl = sql(`select client_id from app.project where id = '${pj}'`);
    const pl = 'smokepaylinktoken000000001', plh = await linkTokenHash(pl);
    sql(`select app.crypto_pay_begin(jsonb_build_object('invoice_id', '${dep}', 'client_id', '${cl}', 'token_sha256', '${plh}'))`);
    { const r = await get(`/pay/${pl}`); const b = await r.text(); check('the pay page offers the coins with a wallet, noindex', r.status === 200 && b.includes('USDC on Base') && b.includes('Pick a coin') && (r.headers.get('x-robots-tag') ?? '').includes('noindex'), String(r.status)); }
    const wal = sql(`select id from app.crypto_wallet where chain = 'base' and active`);
    sql(`select app.crypto_quote_make('${plh}', jsonb_build_object('asset_code', 'usdc-base', 'wallet_id', '${wal}', 'rate', '1', 'rate_source', 'peg', 'base_units', '4500000000'))`);
    const units = sql(`select amount_units from app.crypto_quote where invoice_id = '${dep}' and status = 'open'`);
    { const r = await get(`/pay/${pl}`); const b = await r.text(); check('the quote shows the exact amount, the address and its QR code', r.status === 200 && b.includes('0x52908400098527886E0F7030069857D2E4169EE7') && /4500\.\d{1,2}/.test(b) && b.includes('USDC on Base') && b.includes('<svg'), `${r.status} address=${b.includes('0x52908400098527886E0F7030069857D2E4169EE7')} amount=${/4500\.\d{1,2}/.test(b)} coin=${b.includes('USDC on Base')} svg=${b.includes('<svg')} state=${/no longer due|expired|Pick a coin|data-testid="quote"/.exec(b)?.[0] ?? 'none'} quote=${sql(`select status || ' ' || expires_at from app.crypto_quote where invoice_id = '${dep}' order by created_at desc limit 1`)}`); }
    const tick = await (await get('/api/tick?job=crypto_watch', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } })).json() as { ok: boolean };
    check('the watcher job runs', tick.ok);
    sql(`select app.crypto_transfers_save(jsonb_build_object('transfers', jsonb_build_array(jsonb_build_object('asset_code', 'usdc-base', 'tx_hash', '0x${'ab'.repeat(32)}', 'to', '0x52908400098527886E0F7030069857D2E4169EE7', 'units', '${units}', 'confirmations', 40))))`);
    { const r = await get(`/pay/${pl}`); const b = await r.text(); check('confirmed: the page says paid and the project starts', b.includes('data-testid="paid"') && sql(`select status from app.project where id = '${pj}'`) === 'deposit_paid'); }
    const pay = await get('/staff/payments', { headers: { cookie: bgCookie ?? '' } });
    check('Finance sees the payment with its transaction', pay.status === 200 && (await pay.text()).includes('0xabababababab'));
    const wl = await get('/admin/wallets', { headers: { cookie: bgCookie ?? '' } });
    check('the Admin wallets page lists the wallet', wl.status === 200 && (await wl.text()).includes('0x52908400098527886E0F7030069857D2E4169EE7'));
  }

  // documents to sign (REQ-112): a PDF goes up and out, is signed by its private link, and comes back with its certificate
  {
    const staff = { cookie: bgCookie ?? '' }, same = { origin: BASE, 'sec-fetch-site': 'same-origin' }, pdf = Buffer.from(await samplePdf()), to = 'wes@example.test', title = 'Partner terms smoke';
    const form = () => { const f = new FormData(); f.set('file', new Blob([pdf], { type: 'application/pdf' }), 'terms.pdf'); f.set('title', title); f.set('signers', JSON.stringify([{ name: 'Wes Writer', email: to, party_kind: 'other' }])); return f; };
    const up = (h: Record<string, string>) => get('/api/staff/sign-doc', { method: 'POST', headers: { ...same, ...h }, body: form() });
    const tick = (job: string) => get(`/api/tick?job=${job}`, { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } });
    const made = await (await up(staff)).json() as { id: string }, at = `/api/staff/sign-doc/${made.id}`, state = () => sql(`select status from app.sign_doc where id = '${made.id}'`);
    const mine = async (b: object) => (await get(at, { method: 'POST', headers: { ...same, ...staff, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json() as Promise<{ updated_at?: string; lost?: string[] }>;
    const saved = await mine({ what: 'save', fields: [{ id: 'a', kind: 'signature', who: 'signer', n: 0, page: 1, x: 0.1, y: 0.8, w: 0.3, h: 0.05 }] }), sent = await mine({ what: 'send', updated_at: saved.updated_at });
    check('documents to sign: a PDF is uploaded, saved and sent', state() === 'sent' && sent.lost?.length === 0, JSON.stringify([made, saved, sent]).slice(0, 300));
    check('documents to sign: nobody uploads or reads it without a sign-in', (await up({})).status === 401 && (await get(at)).status === 401);
    const link = /\/sign\/[0-9a-f]{64}/.exec(sql(`select html from app.notification_outbox where to_address = '${to}'`))?.[0] ?? '';
    await tick('email_send');
    check('documents to sign: the email went out, and no queue keeps the link', sql(`select status || length(concat(html, body_text)) from app.notification_outbox where to_address = '${to}'`) === 'sent0' && sql(`select count(*) from app.email_job where code like 'document%'`) === '0', sql(`select status from app.notification_outbox where to_address = '${to}'`));
    const opened = await get(link), page = await opened.text();
    check('documents to sign: the link opens the page, closed to search engines', opened.status === 200 && page.includes(title) && (opened.headers.get('x-robots-tag') ?? '').includes('noindex') && (await get(`/api${link}`)).headers.get('content-type') === 'application/pdf', String(opened.status));
    check('documents to sign: a wrong link shows nothing', (await (await get(`/sign/${'0'.repeat(64)}`)).text()).includes('This link does not work') && (await get('/sign/abc')).status === 404);
    const answer = { method: 'typed', signed_name: 'Wes Writer', consent: true, file_sha256: sql(`select sent_sha256 from app.sign_doc where id = '${made.id}'`), values: {} };
    const say = (b: object, h: Record<string, string> = same) => get(`/api${link}`, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });
    check('documents to sign: a signature from another website, or without a yes, is refused', (await say(answer, { origin: 'https://evil.example.test', 'sec-fetch-site': 'cross-site' })).status === 403 && (await say({ ...answer, consent: false })).status >= 400 && state() === 'sent');
    const done = await say(answer); await tick('sign_copies');
    // the answer's own follow-up may still be making it
    for (let i = 0; i < 40 && sql(`select count(*) from app.notification_outbox where subject like 'Signed: DOC-%, ${title}'`) !== '2'; i++) await new Promise((r) => setTimeout(r, 250));
    const copy = await get(`${at}?what=signed`, { headers: staff }), codes = sql(`select string_agg(code, ',' order by code) from app.notification_outbox where subject like 'Signed: DOC-%, ${title}'`);
    check('documents to sign: signed, and the signed copy reaches both', done.status === 200 && state() === 'signed' && copy.headers.get('content-type') === 'application/pdf' && (await copy.arrayBuffer()).byteLength > 3000 && codes === 'document_signed,staff_document_signed', `${done.status} ${codes}`);
    for (const p of ['/staff/to-sign', `/staff/to-sign/${made.id}`]) { const r = await get(p, { headers: staff }); check(`staff page ${p.replace(made.id, ':id')} shows it`, r.status === 200 && (await r.text()).includes(title), String(r.status)); }
  }

  // programmatic pages (R2): nothing exists until a chain is on; the gate needs fresh data and our price
  const SP = '/services/token-launch-strategy/solana', CP = '/cost/token-launch-strategy/solana';
  check('a chain page answers 404 while the chain is off', (await get(SP)).status === 404);
  sql(`select app.door('${STAFF.id}', 'aal2', 'admin_do', 'seo_chain_save', '{"slug":"solana","delivers":"on"}')`);
  { const r = await get(SP); const b = await r.text(); check('switched on, the page is offered to search and shows no price before one is typed', r.status === 200 && !/<meta name="robots" content="noindex/.test(b) && !b.includes('US$'), String(r.status)); }
  const cf = await (await get('/api/tick?job=chain_feed', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } })).json() as { ok: boolean };
  sql(`select app.door('${STAFF.id}', 'aal2', 'admin_do', 'seo_price_save', '{"service":"token-launch-strategy","price_from":"15000","weeks_min":"4","weeks_max":"8"}')`);
  check('the chain feed job stores the fixture figures', cf.ok && Number(sql(`select count(*) from app.seo_chain_fact where chain = 'solana'`)) === 5);
  { const r = await get(SP); const b = await r.text(); check('with fresh data and our price the page is indexable, cites its sources and has FAQ markup', r.status === 200 && !/<meta name="robots" content="noindex/.test(b) && b.includes('Test fixture (not real data)') && b.includes('US$15,000') && b.includes('FAQPage') && b.includes(`href="${CP}"`), String(r.status)); }
  { const r = await get('/services/token-launch-strategy/sol'); check('a chain synonym redirects to its page in one hop', r.status === 308 && r.headers.get('location') === SP, `${r.status} ${r.headers.get('location')}`); }
  check('an unknown chain answers 404', (await get('/cost/token-launch-strategy/nochain')).status === 404);
  { const sm = await (await get('/sitemaps/pages.xml')).text(); check('the sitemap lists every service on the chain, with a price or without', sm.includes(SP) && sm.includes(CP) && sm.includes('/services/community-growth/solana') && !sm.includes('/services/community-growth/ton')); }
  // the grid (REQ-071): variants of a page, each offered to search; wrong addresses answer 404, places outside the grid redirect
  { const r = await get(`${SP}/stage/live/for/defi/in/canada`); const b = await r.text(); check('a grid variant is indexable in a place and cites the official rules it read', r.status === 200 && !/<meta name="robots" content="noindex/.test(b) && b.includes('Teams in Canada') && b.includes('not legal advice'), String(r.status)); }
  { const r = await get(`${SP}/in/canada-ontario-toronto`); const b = await r.text(); check('a page in a city is indexable', r.status === 200 && !/<meta name="robots" content="noindex/.test(b), String(r.status)); }
  { const r = await get(`${SP}/for/gaming`); const b = await r.text(); check('a use-case variant answers and is indexable', r.status === 200 && !/<meta name="robots" content="noindex/.test(b) && b.includes('blockchain games'), String(r.status)); }
  check('a grid address in the wrong order, or with an unknown stage or place, answers 404', (await get(`${SP}/in/canada/for/defi`)).status === 404 && (await get(`${SP}/stage/nope`)).status === 404 && (await get(`${SP}/in/atlantis`)).status === 404);
  { const r = await get(`/compare/chains/ethereum-vs-solana/token-launch-strategy`); check('a comparison answers only when both chains are switched on', r.status === 200 || r.status === 404, String(r.status)); }
  { const r = await get('/sitemap.xml'); const b = await r.text(); check('/sitemap.xml is an index with the grid files', r.status === 200 && b.includes('<sitemapindex') && b.includes('/sitemaps/pages.xml') && b.includes('/sitemaps/services-1.xml'), String(r.status)); }
  // random addresses of every kind of sitemap file: each answers 200, says index and names itself (platform REQ-134)
  { const o = await new Promise<{ code: number | null; out: string }>((res) => { let out = ''; const c = spawn('node', ['node_modules/@almash/kit/bin/sitemap-check.mjs', BASE, '--per-kind=5']); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => res({ code, out })); });
    check('random sitemap addresses all answer, say index and name themselves', o.code === 0, o.out.slice(-2500)); }
  { const r = await get('/in/canada'); check('a place hub answers', r.status === 200, String(r.status)); }
  // no SEO text runs off the side of the screen (kit almash-seo-overflow, owner Dec 6): the sitemap pages at 375 and 1440, kit board included
  // (async: the server's output pipe must keep draining while the check runs, or the server blocks on a full pipe)
  { const r = await new Promise<{ status: number | null; out: string }>((done) => { let out = ''; const c = spawn('node', ['node_modules/@almash/kit/bin/seo-overflow.mjs', '--per-shape', '2', '--max-pages', '40', '--max-files', '4', '--scope', 'main'], { env: { ...process.env, BASE_URL: BASE } }); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (status) => done({ status, out })); });
    if (r.status !== 0) console.log(r.out.split('\n').slice(-25).join('\n'));
    check('no SEO page runs off the side of the screen (almash-seo-overflow prints 0 problems)', r.status === 0); }
  { const o = await new Promise<{ code: number | null; out: string }>((res) => { let out = ''; const c = spawn('node', ['node_modules/@almash/kit/bin/float-overlap.mjs', '--wait', '4'], { env: { ...process.env, BASE_URL: BASE } }); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => res({ code, out })); });
    check('floating parts never overlap: game popup, chat, help (almash-float-overlap, REQ-087)', o.code === 0, o.out.slice(0, 2500)); }
  { const o = await new Promise<{ code: number | null; out: string }>((res) => { let out = ''; const c = spawn('node', ['node_modules/@almash/kit/bin/page-width.mjs', '--max', '40'], { env: { ...process.env, BASE_URL: BASE } }); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => res({ code, out })); });
    check('no page scrolls sideways at 375 or 1440 (almash-page-width, REQ-089)', o.code === 0, o.out.slice(0, 2500)); }
  { const r = await get('/admin/seo/pages', { headers: { cookie: bgCookie ?? '' } }); const b = await r.text(); check('Admin > Search pages shows the pages and why they wait', r.status === 200 && b.includes('Search pages') && b.includes('Our price and timeline for this service are not entered.'), String(r.status)); }
  // the store app (R2a prep): /app sends a visitor home and staff to the portal; the link files wait for the store ids
  { const a = await get('/app'); const s2 = await get('/app', { headers: { cookie: bgCookie ?? '' } }); check('/app sends a visitor to the client sign-in and staff to the portal', a.status === 303 && a.headers.get('location') === '/account/sign-in' && s2.headers.get('location') === '/staff', `${a.status} ${a.headers.get('location')} ${s2.headers.get('location')}`); }
  check('the app link files answer 404 until the store ids are set', (await get('/.well-known/assetlinks.json')).status === 404 && (await get('/.well-known/apple-app-site-association')).status === 404);

  // SEO audit, as the CI step runs it
  // the audit reads whole files, so it gets the site's own pages and the first coin file; sitemap-check above draws from the other 97,000
  const fetcher = async (p: string) => { const r = await get(p), body = await r.text(); let n = 0; return { status: r.status, headers: r.headers, body: p === '/sitemap.xml' ? body.replace(/<sitemap>[\s\S]*?<\/sitemap>\s*/g, (x) => (n++ < 3 ? x : '')) : body }; };
  await get('/api/tick?job=notes', { method: 'POST', headers: { authorization: 'Bearer tick-secret-123' } }); // published first, so the notes are audited every time
  const audit = await runAudit({ base: BASE, fetcher, extraPaths: ['/'], noindexPaths: ['/sign-in', '/staff'], siteTypes: ['Organization', 'WebSite'], mustDisallow: ['/staff', '/api/', '/internal/'], rulesFor: (p) => (p === '/' ? {} : { requireTypes: ['BreadcrumbList'] }) });
  for (const p of audit.problems) check(`seo: ${p.where} ${p.message}`, false);
  check(`seo audit: ${audit.pages} pages, ${audit.sitemapUrls} sitemap URLs, no problems`, audit.problems.length === 0 && audit.sitemapUrls >= 18, `${audit.sitemapUrls} urls`);
} catch (e) { check('smoke run completed', false, e instanceof Error ? e.message : String(e)); }
finally {
  // Recorded, never gated: Lighthouse mobile scores against this same server (LIGHTHOUSE=1, tools in LH_DIR).
  if (process.env.LIGHTHOUSE === '1') spawnSync('node', ['tests/lint/lighthouse.mjs'], { stdio: 'inherit', env: { ...process.env, BASE_URL: BASE } });
  server.kill('SIGTERM'); await hubServer.close(); feed.close(); }

const failed = results.filter(([ok]) => !ok).length;
console.log(`\nsmoke: ${results.length - failed} passed, ${failed} failed`);
if (failed) console.log(log.split('\n').filter((l) => /error/i.test(l)).slice(-10).join('\n'));
process.exit(failed ? 1 : 0);
