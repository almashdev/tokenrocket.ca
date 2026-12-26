import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { checkPage, freshVisitor, signIn } from './helpers.ts';
import { CONTROL_PORT } from './stack.ts';

test.beforeEach(freshVisitor);

// The client's path after the sale (REQ-030, REQ-031): the weekly results report from staff to the account, a correction,
// the case study from staff to the client's approval, the public pages, and the ways out; then the payment page when the
// amount is short, late or sent twice.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const path = (page: Page) => page.url().replace(/^https?:\/\/[^/]+/, '');
const ADDR = '0x52908400098527886E0F7030069857D2E4169EE7';

/** A project of a client's own with one open invoice, made in the database the way the sale would leave it. */
function project(key: string, status: 'live' | 'delivered') {
  const n = `TR-${key}`;
  const id = sql(`with l as (insert into app.lead (form, name, email, project_name) values ('contact', 'Cleo Client', 'cp-${key}@example.test', 'Orbit ${key}') returning id),
    e as (insert into app.enquiry (number, lead_id, project_name, token_hash) select '${n}', id, 'Orbit ${key}', md5('${key}') || md5('${key}x') from l returning id),
    c as (insert into app.client (email, name, company, activated_at, terms_version, terms_accepted_at) values ('cp-${key}@example.test', 'Cleo Client', 'Orbit Labs ${key}', now(), app.setting_text('billing.terms_version'), now()) returning id),
    p as (insert into app.proposal (enquiry_id, client_id, status, deposit_pct, currency) select e.id, c.id, 'accepted', 50, 'usd' from e, c returning id, enquiry_id, client_id)
    insert into app.project (number, proposal_id, enquiry_id, client_id, status, project_name, currency, delivery_id) select '${n}', p.id, p.enquiry_id, p.client_id, 'accepted', 'Orbit ${key}', 'usd', (select id from app.staff where role = 'delivery' and active order by created_at limit 1) from p returning id`);
  for (const s of ['signed', 'deposit_paid', 'live', ...(status === 'delivered' ? ['delivered'] : [])]) sql(`update app.project set status = '${s}', signed_at = coalesce(signed_at, now())${s === 'live' ? ", started_at = now() - interval '20 days'" : ''}${s === 'delivered' ? ', delivered_at = now()' : ''} where id = '${id}'`);
  sql(`insert into app.milestone (project_id, title, sort, status, due_on) values ('${id}', 'Strategy', 1, 'done', current_date - 5), ('${id}', 'First campaign', 2, 'open', current_date + 9)`);
  return { id, email: `cp-${key}@example.test` };
}
/** Sign in as the client with the emailed link, coming from the page they asked for. */
async function clientIn(page: Page, email: string, to: string) {
  await page.context().clearCookies();
  await page.goto(to);
  await expect(page).toHaveURL(/\/account\/sign-in\?next=/);
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByText('a sign-in link is on its way')).toBeVisible();
  const token = sql(`select data ->> 'token' from app.email_job where code = 'client_sign_in_link' and to_address = '${email}' order by created_at desc limit 1`);
  await page.goto(`/account/verify?t=${token}`);
  await page.getByRole('button', { name: 'Sign in now' }).click();
}

test('weekly results: written, published, read, corrected; then a case study the client approves and withdraws', async ({ page, request }) => {
  test.setTimeout(240_000);
  // a staff record is made at its first sign-in, so this spec also runs alone
  await signIn(page, 'delivery');
  await signIn(page, 'admin');
  const key = `7${test.info().project.name.replace(/\D/g, '').slice(0, 4)}`, pj = project(key, 'live');
  const lead = sql(`select email from app.staff where id = (select delivery_id from app.project where id = '${pj.id}')`);
  expect(lead).not.toBe('');

  await checkPage(page, '/staff/client-reports');
  await expect(page.getByRole('row', { name: new RegExp(`Orbit ${key}`) }).getByText('report due')).toBeVisible();
  await page.goto(`/staff/projects/${pj.id}/reports`);
  const f = page.getByTestId('report-form').first();
  await f.getByLabel('Figure', { exact: true }).fill('Community members');
  await f.getByLabel('Number').fill('1,250');
  await f.getByLabel('Unit').fill('members');
  await f.getByLabel('What happened this week').fill('The first week of calls and answers.');
  await f.getByLabel('What is next').fill('Two calls with partners.');
  await f.getByRole('button', { name: 'Publish to the client' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Say where Community members comes from' })).toBeVisible();
  await expect(f.getByLabel('What happened this week')).toHaveValue('The first week of calls and answers.');
  await f.getByLabel('Where it comes from').fill('https://example.test/dashboard');
  await f.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { name: /^Draft: week of/ })).toBeVisible();
  expect(sql(`select count(*) from app.notice where code = 'report_ready' and project_id = '${pj.id}'`)).toBe('0');
  // an older week, so there is a change and a line
  sql(`update app.project_report set week_start = week_start - 7 where project_id = '${pj.id}'`);
  await page.reload();
  await page.getByRole('button', { name: 'Publish to the client' }).first().click();
  await expect(page.getByText('sent ').first()).toBeVisible();
  const g = page.getByTestId('report-form').first();
  await expect(g.getByLabel('Figure', { exact: true })).toHaveValue('Community members');
  await g.getByLabel('Number').fill('1290');
  await g.getByLabel('What happened this week').fill('Forty people joined after the open call.');
  await g.getByLabel('What is next').fill('The first campaign starts.');
  await g.getByRole('button', { name: 'Publish to the client' }).click();
  await expect(page.getByText('Up 40 (3.2%) since last week')).toBeVisible();
  await checkPage(page, `/staff/projects/${pj.id}/reports`);

  // the client: sign in lands on the page they asked for
  await clientIn(page, pj.email, `/account/projects/${pj.id}/reports`);
  await expect(page).toHaveURL(new RegExp(`/account/projects/${pj.id}/reports`));
  await expect(page.getByText('Up 40 (3.2%) since last week')).toBeVisible();
  await expect(page.getByRole('img', { name: /Community members from 1,250 members/ })).toBeVisible();
  await checkPage(page, `/account/projects/${pj.id}/reports`);
  await checkPage(page, '/account');
  await expect(page.getByText('1 of 2 milestones done')).toBeVisible();
  await checkPage(page, `/account/projects/${pj.id}`);
  const st = await page.request.get('/account/statement');
  expect([st.status(), st.headers()['content-type']]).toEqual([200, 'application/pdf']);
  expect((await request.get('/account/statement')).status()).toBe(404);

  await signIn(page, 'admin');
  await page.goto(`/staff/projects/${pj.id}/reports`);
  await page.getByText('Correct this report').first().click();
  const fix = page.getByTestId('report-form').first();
  await fix.getByLabel('Number').fill('1280');
  await fix.getByLabel(/What you corrected and why/).fill('Ten people were counted twice.');
  await fix.getByRole('button', { name: 'Save the correction and tell the client' }).click();
  await expect(page.getByText(/Corrected .*Ten people were counted twice/)).toBeVisible();

  // the case study
  sql(`update app.project set status = 'delivered', delivered_at = now() where id = '${pj.id}'`);
  await checkPage(page, '/staff/case-studies');
  await page.getByRole('row', { name: new RegExp(`Orbit ${key}`) }).getByRole('button', { name: 'Start a case study' }).click();
  await page.getByRole('row', { name: new RegExp(`Orbit ${key}`) }).getByRole('link').click();
  const c = page.getByTestId('case-form'), title = `A community before launch ${key}`;
  await c.getByLabel(/^Title/).fill(title);
  await c.getByLabel('The challenge').fill('The team had a product and no community to tell about it yet.');
  await c.getByLabel('What we did').fill('We ran a weekly plan of calls, answers and events with the team.');
  await c.getByLabel(/Community members: 1,280 members/).check();
  await c.getByRole('button', { name: 'Save and send to the client' }).click();
  await expect(page.getByText('The client is reading it.')).toBeVisible();
  await checkPage(page, path(page).split('?')[0]!);
  const staffPage = path(page).split('?')[0]!;
  expect((await request.get('/case-studies')).status()).toBe(404);

  const token = sql(`select link_token from app.case_study where project_id = '${pj.id}'`);
  await page.context().clearCookies();
  await checkPage(page, `/approve/${token}`);
  await page.getByLabel('You may show our name').check();
  await page.getByLabel('Your words (optional)').fill('They kept every date.');
  await page.getByRole('button', { name: 'Approve this text' }).click();
  await expect(page.getByTestId('case-state')).toContainText('It goes on the site after one last check');

  await signIn(page, 'admin');
  await page.goto(staffPage);
  await page.getByRole('button', { name: 'Publish on the site' }).click();
  await expect(page.getByRole('link', { name: 'See it on the site' })).toBeVisible();
  const slug = `/case-studies/a-community-before-launch-${key}`;
  await page.context().clearCookies();
  await checkPage(page, slug);
  await expect(page.getByText('They kept every date.')).toBeVisible();
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!) as { '@graph': Array<Record<string, unknown>> };
  const art = ld['@graph'].find((n) => n['@type'] === 'Article')!;
  expect([art.headline, !!art.datePublished, (art.author as Record<string, string>)['@id']?.endsWith('#organization')]).toEqual([title, true, true]);
  expect(ld['@graph'].some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
  await checkPage(page, '/case-studies');
  for (const p of ['/sitemaps/pages.xml', '/llms.txt', '/api/search/index']) expect(await (await request.get(p)).text(), p).toContain(slug);
  await page.goto('/');
  await expect(page.getByTestId('proof')).toContainText(title);
  await checkPage(page, '/');

  await page.goto(`/approve/${token}`);
  await page.getByRole('button', { name: 'Withdraw the case study' }).click();
  await expect(page.getByTestId('case-state')).toContainText('You withdrew it');
  expect((await request.get(slug)).status()).toBe(404);
  expect((await request.get('/case-studies')).status()).toBe(404);
  expect(await (await request.get('/llms.txt')).text()).not.toContain(slug);
});

test('the Almash login opens the account of the proven address, and nobody else\'s', async ({ page }) => {
  const key = `6${test.info().project.name.replace(/\D/g, '').slice(0, 4)}`, pj = project(key, 'live');
  const holder = (email: string) => fetch(`http://127.0.0.1:${CONTROL_PORT}/customer/${encodeURIComponent(email)}`, { method: 'POST' });
  await page.goto('/account/almash/callback?code=x&state=y');
  await expect(page.getByText('That sign-in took too long or was started in another browser.')).toBeVisible();
  await checkPage(page, '/account/sign-in?almash=cancelled');
  await holder('stranger@example.test');
  await page.getByRole('link', { name: 'Continue with your Almash account' }).click();
  await expect(page.getByText('There is no account here for that email address yet.')).toBeVisible();
  expect(sql(`select count(*) from app.client where email = 'stranger@example.test'`)).toBe('0');
  await holder(pj.email);
  await page.goto('/account/sign-in?next=/account/profile');
  await page.getByRole('link', { name: 'Continue with your Almash account' }).click();
  await expect(page).toHaveURL(/\/account\/profile$/);
  await expect(page.getByText(pj.email).first()).toBeVisible();
  // the app: the verifier never leaves it, and the browser hands back a code that is worth nothing alone
  const post = async (path: string, body: unknown) => (await page.request.post(`/api/m/v1/auth/almash/${path}`, { data: body, headers: { 'x-tr-build': '1' } })).json() as Promise<{ ok: boolean; data: { url: string; verifier: string; token: string } }>;
  const start = (await post('start', {})).data;
  await page.goto(start.url);
  await expect(page).toHaveURL(/\/app\/account-callback\?code=/);
  const code = new URL((await page.getByRole('link', { name: 'Open the app' }).getAttribute('href'))!).searchParams.get('code');
  expect((await post('exchange', { code, verifier: 'A'.repeat(43) })).ok).toBe(false);
  const again = (await post('start', {})).data;
  await page.goto(again.url);
  const good = new URL((await page.getByRole('link', { name: 'Open the app' }).getAttribute('href'))!).searchParams.get('code');
  const done = await post('exchange', { code: good, verifier: again.verifier });
  expect(done.ok).toBe(true);
  const me = await (await page.request.get('/api/m/v1/me', { headers: { 'x-tr-build': '1', authorization: `Bearer ${done.data.token}` } })).json() as { data: { email: string } };
  expect(me.data.email).toBe(pj.email);
  expect((await post('exchange', { code: good, verifier: again.verifier })).ok).toBe(false);
});

test('payment: the exact link and warning, half sent, too late, sent for the first coin, and help from Finance', async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, 'admin');
  const key = `8${test.info().project.name.replace(/\D/g, '').slice(0, 4)}`, pj = project(key, 'live');
  sql(`select app.door(id, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"${ADDR}"}') from app.staff where role = 'admin' and active and not exists (select 1 from app.crypto_wallet where chain = 'base' and active) limit 1`);
  sql(`select app.invoice_add('${pj.id}', 'other', 'Extra', 123457)`);
  // one wallet serves every invoice: a half payment that fits two open amounts waits for Finance, so an earlier run's amount ends here
  sql(`update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced')`);
  await clientIn(page, pj.email, '/account');
  await page.getByTestId('owed').getByRole('button', { name: 'Pay USD 1,234.57' }).click();
  await expect(page).toHaveURL(/\/pay\//);
  const pay = path(page), inv = `(select id from app.invoice where project_id = '${pj.id}')`;
  await page.getByRole('button', { name: 'USDC on Base' }).click();
  await expect(page.getByTestId('time-left')).toHaveText(/\(\d{1,2}:\d{2} left\)/);
  await expect(page.getByTestId('network-warning')).toContainText('Send only USDC, and only on the Base network');
  const [units, contract] = sql(`select q.amount_units || '|' || a.contract from app.crypto_quote q join app.crypto_asset a on a.code = q.asset_code where q.invoice_id = ${inv} and q.status = 'open'`).split('|');
  expect(await page.getByTestId('open-wallet').getAttribute('href')).toBe(`ethereum:${contract}@8453/transfer?address=${ADDR}&uint256=${units}`);
  if (page.viewportSize()!.width < 640) await expect(page.getByTestId('open-wallet')).toBeVisible(); else await expect(page.getByTestId('open-wallet')).toBeHidden();
  await checkPage(page, pay);

  // half arrives: credited, the rest stays due and is asked for afresh
  await page.getByRole('button', { name: 'Send half (test)' }).click();
  await expect(page.getByTestId('seen')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm it (test)' }).click();
  await expect(page.getByText(/less than the .* asked, and credited it/)).toBeVisible();
  await expect(page.getByText('Still due', { exact: true })).toBeVisible();
  await checkPage(page, pay);

  // too late: the amount is gone at its time, before the database's own tick
  await page.getByRole('button', { name: 'USDC on Base' }).click();
  await expect(page.getByTestId('quote')).toBeVisible();
  sql(`update app.crypto_quote set expires_at = created_at + interval '1 millisecond' where invoice_id = ${inv} and status = 'open'`);
  await page.reload();
  await expect(page.getByText('The time for this amount is over.')).toBeVisible();
  await expect(page.getByTestId('address')).toHaveCount(0);

  await page.getByText('I paid, but it does not show here').click();
  await page.getByLabel('Transaction hash (your wallet shows it)').fill('not a hash!');
  await page.getByRole('button', { name: 'Ask Finance to look' }).click();
  await expect(page.getByText('Paste the transaction hash on its own')).toBeVisible();
  await page.getByLabel('Transaction hash (your wallet shows it)').fill(`0x${'ab'.repeat(32)}`);
  await page.getByRole('button', { name: 'Ask Finance to look' }).click();
  await expect(page.getByText('Thank you. Finance is looking for it')).toBeVisible();
  expect(sql(`select count(*) from app.todo where subject = 'payment_help:' || ${inv} and done_at is null`)).toBe('1');

  // the client's own details keep, the country included
  await page.goto('/account/profile');
  await page.getByLabel(/^Country/).selectOption({ label: 'Canada' });
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByLabel(/^Country/)).toHaveValue('CA');
});
