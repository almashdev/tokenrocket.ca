// The site with made-up people, for the Simulator tour (look.mjs): it serves the built site on the database the browser tests
// just filled, signs one person of every role in the way the app does, and says on 127.0.0.1:3403 who they are.
//   GET /__people          the main screens of each role
//   GET /__errors          what the app reported since the last ask (it posts to /__error)
//   GET /__person?who=x    from now on the app is signed in as x;  GET /__person  the token of that person
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { chromium } from '@playwright/test';

process.env.KEEP_DB = '1';
const { default: start, CONTROL_PORT, STAFF_ID } = await import('../../../../tests/e2e/stack.ts');
await start();
const API = `http://127.0.0.1:${process.env.WEB_PORT ?? '3105'}/api/m/v1`;
const sql = (q: string) => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
let calls = 0;
async function post(path: string, body: unknown): Promise<Record<string, string>> {
  const r = await fetch(API + path, { method: 'POST', headers: { 'x-tr-build': '1', 'content-type': 'application/json', 'cf-connecting-ip': `198.51.100.${++calls}` }, body: JSON.stringify(body) });
  const j = await r.json() as { data?: Record<string, string>; error?: string };
  if (!j.data) throw new Error(`${path}: ${r.status} ${j.error ?? ''}`);
  return j.data;
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
async function staff(role: string): Promise<string> {
  await fetch(`http://127.0.0.1:${CONTROL_PORT}/role/${role}`, { method: 'POST' });
  const s = await post('/auth/staff/start', {}), page = await (await browser.newContext()).newPage();
  await page.goto(s.url!);
  await page.getByRole('button', { name: 'Continue to the app' }).click();
  const back = new URL((await page.getByRole('link', { name: 'Open the app' }).getAttribute('href'))!);
  return (await post('/auth/staff/exchange', { code: back.searchParams.get('code'), verifier: s.verifier })).token!;
}
async function client(email: string): Promise<string> {
  await post('/auth/link', { email });
  return (await post('/auth/exchange', { token: sql(`select data ->> 'token' from app.email_job where code = 'client_sign_in_link' and to_address = '${email}' order by created_at desc limit 1`) })).token!;
}
async function investor(email: string): Promise<string> {
  await post('/v/investor/sign-in?act=send', { email });
  const link = sql(`select substring(body_text from '/investor/in/([A-Za-z0-9_-]{43})') from app.notification_outbox where to_address = '${email}' and body_text ~ '/investor/in/' order by created_at desc limit 1`);
  return (await post(`/v/investor/in/${link}?act=exchange`, {})).token!;
}
const [project, owner] = sql(`select p.id, c.email from app.project p join app.client c on c.id = p.client_id order by (select count(*) from app.project_report r where r.project_id = p.id) desc, p.created_at desc limit 1`).split('|');
// a payment of theirs that the network confirms now: the Lock Screen card and the Dynamic Island show it (REQ-044)
sql(`with i as (insert into app.invoice (number, project_id, client_id, kind, label, currency, subtotal_cents, total_cents, due_on)
    select p.number || '-90', p.id, p.client_id, 'other', 'Extra campaign week', 'usd', 120000, 120000, current_date + 7 from app.project p where p.id = '${project}' returning id, client_id),
  w as (insert into app.crypto_wallet (chain, label, address, active) values ('base', 'Demo', '0x' || repeat('d', 40), false) returning id),
  q as (insert into app.crypto_quote (invoice_id, client_id, asset_code, wallet_id, address, currency, due_cents, rate, rate_source, amount_units, status, expires_at, watch_until)
    select i.id, i.client_id, 'usdc-base', w.id, '0x' || repeat('d', 40), 'usd', 120000, 1, 'fixed', 1200000000, 'seen', now() + interval '20 minutes', now() + interval '2 days' from i, w returning id)
  insert into app.crypto_transfer (chain, asset_code, tx_hash, to_address, amount_units, match, quote_id, at, last_seen_at) select 'base', 'usdc-base', '0x' || repeat('e', 64), '0x' || repeat('d', 40), 1200000000, 'exact', id, now(), now() + interval '1 day' from q`);
const lead = sql(`select id from app.lead where merged_into is null and owner_id is null order by created_at desc limit 1`), holder = sql(`select email from app.investor order by created_at desc limit 1`);
if (!project || !owner || !lead || !holder) throw new Error('the demo data is missing: run the browser tests client-path and app-views first');
const day = ['staff/tasks', 'staff/unanswered', 'staff/alerts', `staff/projects/${project}`, 'staff/guide', 'staff/academy'];
const people: Record<string, { token: string | null; pages: string[] }> = {
  visitor: { token: null, pages: ['services', 'services/token-launch-strategy', 'services/community-growth', 'how-we-work', 'faq', 'contact', 'about', 'guide', 'notes', 'tools', 'playbooks', 'crypto', 'search?q=launch', 'chat', 'account/sign-in', 'more'] },
  client: { token: await client(owner), pages: ['account', `account/projects/${project}`, `account/projects/${project}/reports`, 'account/updates', 'account/rewards', 'account/notifications', 'account/profile'] },
  investor: { token: await investor(holder), pages: ['investor', 'investor/documents', 'investor/updates'] },
  sales: { token: await staff('sales'), pages: ['staff/leads', `staff/leads/${lead}`, 'staff/enquiries', 'staff/chat', 'staff/visitors', 'staff/referrals', 'staff/my-page', ...day] },
  delivery: { token: await staff('delivery'), pages: ['staff/projects', 'staff/client-reports', 'staff/case-studies', 'staff/reviews', 'staff/data-checks', ...day] },
  finance: { token: await staff('finance'), pages: ['staff/money', 'staff/payments', 'staff/approvals', 'staff/accounting', 'staff/reports', ...day] },
  admin: { token: await staff('admin'), pages: ['admin', 'admin/clients', 'admin/settings', 'admin/prices', 'admin/wallets', 'admin/kpis', 'admin/hub/money', 'admin/hub/content', 'admin/hub/team', 'admin/hub/health', 'staff/leads', 'staff/payments', 'staff/live'] }
};
await browser.close();
let now = 'visitor';
const errors: string[] = [];
createServer(async (req, res) => {
  const u = new URL(req.url ?? '/', 'http://x'), who = u.searchParams.get('who');
  // the hub is asked again during a long tour: it answers with the role of the person on the screen
  if (who && who in STAFF_ID) await fetch(`http://127.0.0.1:${CONTROL_PORT}/role/${who}`, { method: 'POST' });
  if (u.pathname === '/__error') { let body = ''; for await (const c of req) body += String(c); errors.push(body.slice(0, 600)); res.writeHead(204).end(); return; }
  const out = u.pathname === '/__errors' ? errors.splice(0) : u.pathname === '/__people' ? Object.fromEntries(Object.entries(people).map(([k, v]) => [k, v.pages])) : u.pathname !== '/__person' || (who && !people[who]) ? null : { token: people[now = who ?? now]!.token };
  res.writeHead(out ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(out));
}).listen(3403, '127.0.0.1', () => console.log('ready'));
