import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { checkPage, freshVisitor, signIn, tablesFit } from './helpers.ts';

test.beforeEach(freshVisitor);

// What staff do with a client's account (0165): View as, emails from the record, put a step right, files, and two accounts of one person.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const K = () => test.info().project.name.replace(/\D/g, '').slice(0, 4);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const USD = (key: string) => `cs-${key}@example.test`;
/** A client with an account and a project in `status`, as the sale leaves it. */
function project(key: string, status: 'deposit_paid' | 'live' | 'delivered' = 'live', name = 'Cleo Client', company = `Orbit Labs ${key}`) {
  const n = `TR-C${key}`, email = USD(key);
  const id = sql(`with l as (insert into app.lead (form, name, email, project_name) values ('contact', '${name}', '${email}', 'Orbit ${key}') returning id),
    e as (insert into app.enquiry (number, lead_id, project_name, token_hash) select '${n}', id, 'Orbit ${key}', md5('${n}') || md5('${n}x') from l returning id),
    c as (insert into app.client (email, name, company, activated_at, terms_version, terms_accepted_at) values ('${email}', '${name}', '${company}', now(), app.setting_text('billing.terms_version'), now()) returning id),
    p as (insert into app.proposal (enquiry_id, client_id, status, deposit_pct, currency) select e.id, c.id, 'accepted', 50, 'usd' from e, c returning id, enquiry_id, client_id)
    insert into app.project (number, proposal_id, enquiry_id, client_id, status, project_name, currency, delivery_id, sales_id) select '${n}', p.id, p.enquiry_id, p.client_id, 'accepted', 'Orbit ${key}', 'usd',
      (select id from app.staff where role = 'delivery' and active order by created_at limit 1), (select id from app.staff where role = 'sales' and active order by created_at limit 1) from p returning id`);
  const all = ['signed', 'deposit_paid', 'live', 'delivered'];
  for (const s of all.slice(0, all.indexOf(status) + 1)) sql(`update app.project set status = '${s}', signed_at = coalesce(signed_at, now() - interval '30 days')${s === 'live' ? ", started_at = now() - interval '20 days'" : ''}${s === 'delivered' ? ', delivered_at = now()' : ''} where id = '${id}'`);
  sql(`insert into app.milestone (project_id, title, sort, status, due_on) values ('${id}', 'Strategy', 1, 'done', current_date - 5), ('${id}', 'First campaign', 2, 'review', current_date + 9)`);
  return { id, email, name, company, client: sql(`select client_id from app.project where id = '${id}'`) };
}
/** Signs in as the client with the emailed link. */
async function clientIn(page: Page, email: string, to = '/account') {
  await page.context().clearCookies();
  await page.goto(`/account/sign-in?next=${encodeURIComponent(to)}`);
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByText('a sign-in link is on its way')).toBeVisible();
  const token = sql(`select data ->> 'token' from app.email_job where code = 'client_sign_in_link' and to_address = '${email}' order by created_at desc limit 1`);
  await page.goto(`/account/verify?t=${token}`);
  await page.getByRole('button', { name: 'Sign in now' }).click();
  await expect(page).toHaveURL(new RegExp(`${to}$`));
}
const allStaff = async (page: Page) => { for (const r of ['delivery', 'sales', 'finance', 'admin'] as const) await signIn(page, r); };

test('View as: an Admin sees the account, every write is refused, and it ends', async ({ page, request }) => {
  test.setTimeout(240_000);
  await allStaff(page);
  const pj = project(`v${K()}`);
  sql(`insert into app.project_message (project_id, author, body) values ('${pj.id}', 'staff', 'Welcome aboard.')`);
  const state = () => sql(`select md5(concat_ws('|', (select to_jsonb(c)::text from app.client c where id = '${pj.client}'), (select jsonb_agg(to_jsonb(m) order by m.id)::text from app.milestone m where project_id = '${pj.id}'), (select count(*) from app.project_message where project_id = '${pj.id}'),
    (select jsonb_agg(to_jsonb(n) order by n.id)::text from app.notice n where client_id = '${pj.client}'), (select count(*) from app.client_session where client_id = '${pj.client}'), (select count(*) from app.pay_link where client_id = '${pj.client}'), (select count(*) from app.scope_change where project_id = '${pj.id}'), (select count(*) from app.referral_partner where client_id = '${pj.client}')))`);
  const before = state();

  await page.goto(`/admin/clients?q=${pj.email}`);
  await page.getByRole('button', { name: `View as ${pj.name}` }).first().click();
  await expect(page).toHaveURL(/\/account$/);
  const bar = page.getByTestId('view-as');
  await expect(bar).toContainText(`Viewing as ${pj.name}`);
  await expect(bar).toContainText('You can look, not change');
  for (const p of ['/account', `/account/projects/${pj.id}`, '/account/updates', '/account/rewards', '/account/notifications', '/account/profile']) { await checkPage(page, p); await expect(bar, p).toBeVisible(); }
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeDisabled();
  expect(await page.request.get('/account/statement').then((r) => [r.status(), r.headers()['content-type']])).toEqual([200, 'application/pdf']);

  // the buttons are off; switched on again by hand, the server still refuses every one of them
  const tried: string[] = [];
  for (const p of [`/account/projects/${pj.id}`, '/account/profile', '/account/notifications']) {
    await page.goto(p, { waitUntil: 'networkidle' });
    const n = await page.locator('main form button').count();
    expect(n, p).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      await page.goto(p, { waitUntil: 'networkidle' });
      const b = page.locator('main form button').nth(i);
      await expect(b).toBeDisabled();
      await page.evaluate(() => { document.querySelectorAll('fieldset[disabled]').forEach((f) => f.removeAttribute('disabled')); document.querySelectorAll('main form').forEach((f) => { (f as HTMLFormElement).noValidate = true; }); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
      await b.evaluate((x) => { for (const e of Array.from((x as HTMLButtonElement).form!.elements)) if ((e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && ['text', 'email'].includes(e.type))) && !e.value) e.value = 'An Admin typed this'; });
      tried.push(`${p} ${await b.textContent()}`);
      await b.evaluate((e) => (e as HTMLButtonElement).click());
      await expect(page.getByText('Nothing can be changed here').first(), tried.at(-1)).toBeVisible();
      await expect(bar).toBeVisible();
    }
  }
  expect(tried.length).toBeGreaterThan(6);
  // a private link of the client does not open in this browser, and nothing is posted to one
  for (const p of ['/proposal/abcdefghijklmnopqrstuvwxyzabcdefghijklmnopq', '/pay/abcdefghijklmnopqrstuvwxyzabcdefghijklmnopq', '/approve/abcdefghijklmnopqrstuvwxyzabcdefghijklmnopq', '/review/abcdefghijklmnopqrstuvwxyzabcdefghijklmnopq', `/my-request/${'a'.repeat(64)}`]) {
    await page.goto(p); await expect(page.getByRole('heading', { name: 'This link stays closed' }), p).toBeVisible();
    expect((await page.request.post(p, { data: '', headers: { origin: new URL(page.url()).origin } })).status(), p).toBe(403);
  }
  expect(state(), 'nothing of the client changed').toBe(before);
  expect(sql(`select count(*) from app.audit_log where action = 'view_as_start' and subject like '%${pj.client}%'`)).toBe('1');

  // it runs out: the pages say so, and never show another account
  sql(`update app.view_as set created_at = created_at - interval '40 minutes', expires_at = expires_at - interval '40 minutes' where ended_at is null`);
  await page.goto(`/account/projects/${pj.id}`);
  await expect(page.getByRole('heading', { name: 'This view has ended' })).toBeVisible();
  await checkPage(page, '/account/viewing');
  expect((await page.request.get('/account/statement')).status()).toBe(404);
  await page.getByRole('button', { name: 'Go to Clients' }).click();
  await expect(page).toHaveURL(/\/admin\/clients$/);
  await page.goto('/account'); await expect(page).toHaveURL(/\/account\/sign-in/);

  // Stop, from the page of the client; then the copied cookie is worth nothing without the Admin
  await page.goto(`/admin/clients?history=${pj.client}`);
  await page.getByRole('button', { name: `View as ${pj.name}` }).click();
  const cookie = (await page.context().cookies()).find((c) => c.name === 'tr_view_as')!;
  expect((await request.get('/account', { headers: { cookie: `tr_view_as=${cookie.value}` }, maxRedirects: 0 })).status()).toBe(307);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page).toHaveURL(/\/admin\/clients/);
  expect(sql(`select count(*) from app.audit_log where action = 'view_as_end' and subject like '%${pj.client}%'`)).not.toBe('0');

  for (const role of ['sales', 'delivery', 'finance'] as const) {
    await signIn(page, role);
    const r = await page.request.post('/staff/view-as', { form: { id: pj.client, kind: 'client' }, headers: { origin: new URL(page.url()).origin }, maxRedirects: 0 });
    expect([r.status(), r.headers().location], role).toEqual([303, '/staff']);
    expect((await page.context().cookies()).some((c) => c.name === 'tr_view_as'), role).toBe(false);
  }
});

test('View as an investor: the portal opens and its notices stay unread', async ({ page }) => {
  await signIn(page, 'admin');
  const email = `inv-${K()}@example.test`;
  const id = sql(`insert into app.investor (name, email) values ('Ivy Investor ${K()}', '${email}') returning id`);
  await page.goto('/admin/investors');
  await page.getByRole('button', { name: `View as Ivy Investor ${K()}` }).click();
  await expect(page).toHaveURL(/\/investor$/);
  for (const p of ['/investor', '/investor/documents', '/investor/updates']) { await checkPage(page, p); await expect(page.getByTestId('view-as')).toContainText('Ivy Investor'); }
  expect((await page.request.post('/investor/sign-out', { headers: { origin: new URL(page.url()).origin } })).status()).toBe(403);
  expect(sql(`select (last_seen_at is null) || ' ' || (select count(*) from app.investor_session where investor_id = '${id}') from app.investor where id = '${id}'`)).toBe('true 0');
  await page.goto('/investor');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page).toHaveURL(/\/admin\/investors/);
  await tablesFit(page);
  sql(`delete from app.investor where id = '${id}'`);
});

test('Email a client from the project: in their conversation, and the answer is a To do for the writer', async ({ page }) => {
  test.setTimeout(180_000);
  await allStaff(page);
  const pj = project(`m${K()}`), box = page.getByTestId('lead-email');
  await signIn(page, 'finance');
  await page.goto(`/staff/projects/${pj.id}`);
  await expect(page.getByRole('heading', { name: 'Email the client' })).toHaveCount(0);
  await signIn(page, 'delivery');
  await checkPage(page, `/staff/projects/${pj.id}`);
  await box.getByRole('button', { name: `Email ${pj.email}` }).click();
  await box.getByLabel('Subject').fill('The plan for next week');
  await box.getByLabel('Message').fill('Hello Cleo, here is the plan for next week.');
  await box.getByRole('button', { name: /^Send/ }).click();
  await expect(box.getByText('Sent.')).toBeVisible();
  expect(sql(`select count(*) from app.notification_outbox where to_address = '${pj.email}' and subject = 'The plan for next week'`)).toBe('1');
  await page.goto(`/staff/inbox?c=${pj.client}`);
  await expect(page.getByText('here is the plan for next week').filter({ visible: true }).first()).toBeVisible();
  // the client answers by email
  const id = `cs-answer-${K()}-${Date.now()}`;
  sql(`update app.notification_outbox set message_id = '${id}-out', status = 'sent' where to_address = '${pj.email}' and subject = 'The plan for next week'`);
  sql(`select app.inbox_mail_in(jsonb_build_object('message_id', '<${id}@example.test>', 'from', '${pj.email}', 'to', 'hello@example.test', 'subject', 'Re: The plan for next week', 'body', 'Can we move it to Friday?', 'words', 'Can we move it to Friday?', 'at', now(), 'proven', true, 'in_reply_to', '<${id}-out@example.test>'))`);
  await page.goto('/staff/tasks');
  const todo = page.getByRole('link', { name: /Cleo Client.* answered your email/ }).first();
  await expect(todo).toBeVisible();
  await todo.click();
  await expect(page.getByText('Can we move it to Friday?').filter({ visible: true }).first()).toBeVisible();
  await signIn(page, 'sales');
  await page.goto('/staff/tasks');
  await expect(page.getByText(/Orbit.*answered your email/)).toHaveCount(0);
  // the Admin, from the client page
  await signIn(page, 'admin');
  await checkPage(page, `/admin/clients?history=${pj.client}`);
  await box.getByRole('button', { name: `Email ${pj.email}` }).click();
  await page.getByLabel('Subject').fill('Your account');
  await page.getByLabel('Message').fill('A short note from the team.');
  await page.getByRole('button', { name: /^Send/ }).click();
  await expect(page.getByText('Sent.')).toBeVisible();
  expect(sql(`select count(*) from app.todo where kind = 'mail_answer' and done_at is null and url like '%${pj.client}'`), 'answered, so the To do is done').toBe('0');
});

test('A step put right: the day, an undo and an Admin who passes a blocked one, with a reason and nobody emailed', async ({ page }) => {
  test.setTimeout(180_000);
  await allStaff(page);
  const pj = project(`f${K()}`), ms = sql(`select id from app.milestone where project_id = '${pj.id}' and title = 'Strategy'`), form = page.getByTestId('step-fix');
  sql(`update app.milestone set done_at = now() where id = '${ms}'`);
  sql(`select app.notify('milestone_done', 'client', '${pj.client}', '${pj.id}', null, '{"milestone":"Strategy"}', false, 'e2e-fix-${pj.id}')`);
  const mails = () => sql(`select count(*) from app.email_job where to_address = '${pj.email}'`), before = mails();
  await signIn(page, 'delivery');
  await page.goto(`/staff/projects/${pj.id}`);
  await page.getByRole('link', { name: 'Undo or change the day' }).first().click();
  await expect(page.getByTestId('step-sent')).toContainText('was already sent this about it');
  await expect(page.getByText('milestone done')).toBeVisible();
  await checkPage(page, `/staff/projects/${pj.id}/fix?step=${ms}`);
  // what is missing is said beside the button, and what was typed stays
  await form.getByLabel('Why').fill('It was done on Monday');
  await form.getByRole('button', { name: 'Save the change' }).click();
  await expect(form.getByRole('alert')).toContainText('what to change');
  await form.getByText('Change the day it was done').click();
  await form.getByLabel('The real day').fill(sql(`select to_char(now() at time zone 'America/Toronto' + interval '5 days', 'YYYY-MM-DD')`));
  await form.getByRole('button', { name: 'Save the change' }).click();
  await expect(form.getByRole('alert')).toContainText('Pick a day from');
  await expect(form.getByLabel('Why')).toHaveValue('It was done on Monday');
  const day = sql(`select to_char(now() at time zone 'America/Toronto' - interval '2 days', 'YYYY-MM-DD')`);
  await form.getByLabel('The real day').fill(day);
  await form.getByRole('button', { name: 'Save the change' }).click();
  await expect(page.getByText('The client was not emailed.').first()).toBeVisible();
  await expect(page.getByTestId('step-fixes')).toContainText('It was done on Monday');
  expect(sql(`select to_char(done_at at time zone 'America/Toronto', 'YYYY-MM-DD') from app.milestone where id = '${ms}'`)).toBe(day);
  expect(mails()).toBe(before);
  // undone, and the client told
  await page.goto(`/staff/projects/${pj.id}/fix?step=${ms}`);
  await form.getByText('Undo: it is not delivered').click();
  await form.getByLabel('Why').fill('Two pages are still missing');
  await form.getByLabel('Tell the client').check();
  await form.getByLabel('What the client reads').fill('We marked the strategy done too early. Two pages follow on Friday.');
  await form.getByRole('button', { name: 'Save the change' }).click();
  await expect(page.getByText('The client is told.').first()).toBeVisible();
  expect(sql(`select count(*) from app.email_job where to_address = '${pj.email}' and code = 'project_step_corrected'`)).toBe('1');
  // delivery cannot pass what is open; an Admin can, and it is in the log
  await page.goto(`/staff/projects/${pj.id}/fix`);
  await expect(form.getByText('Mark it delivered with milestones still open')).toHaveCount(0);
  await signIn(page, 'admin');
  await page.goto(`/staff/projects/${pj.id}`);
  await page.getByRole('link', { name: 'Undo this step or change its day' }).click();
  await form.getByText('Mark it delivered with milestones still open').click();
  await form.getByLabel('Why').fill('The client took the rest over');
  await form.getByRole('button', { name: 'Save the change' }).click();
  await expect(page.getByTestId('step-fixes')).toContainText('The client took the rest over');
  await checkPage(page, `/staff/projects/${pj.id}`);
  // money is not undone here
  sql(`update app.project set status = 'cancelled', cancel_reason = 'Stopped' where id = (select id from app.project where id = '${project(`g${K()}`, 'deposit_paid').id}')`);
  const g = sql(`select id from app.project where project_name = 'Orbit g${K()}'`);
  await page.goto(`/staff/projects/${g}/fix`);
  await expect(page.getByText('money goes back with a refund')).toBeVisible();
  // the client reads the correction in the account
  await clientIn(page, pj.email, '/account/updates');
  await expect(page.getByText('Two pages follow on Friday')).toBeVisible();
});

test('A client sends files; only the people of the project open them; they go after the months set', async ({ page, request }) => {
  test.setTimeout(150_000);
  await allStaff(page);
  const pj = project(`u${K()}`), box = page.getByTestId('project-files'), at = `/account/projects/${pj.id}`;
  await clientIn(page, pj.email, at);
  await box.locator('input[type=file]').setInputFiles([{ name: 'brand guide.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 brand guide') }, { name: 'logo.png', mimeType: 'image/png', buffer: PNG }]);
  const list = page.getByTestId('my-files');
  await expect(list.getByRole('link')).toHaveCount(2);
  await expect(list).toContainText('PNG picture');
  // a file that says it is a PDF and is not: refused by its bytes, in plain words
  await box.locator('input[type=file]').setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<script>alert(1)</script>') });
  await expect(page.getByText('Only a PDF, JPG or PNG file can be used.').first()).toBeVisible();
  await box.getByRole('button', { name: /^Remove/ }).first().click();
  await checkPage(page, at);
  // the phone app: the same file form and the same rules, and a link that opens the file for five minutes
  const ip = { 'cf-connecting-ip': `203.0.113.${10 + Number(K()) % 200}` }, app = (p: string, token?: string) => ({ url: `/api/m/v1${p}`, headers: { ...ip, 'x-tr-build': '1', ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  const a1 = app('/auth/link'); await request.post(a1.url, { headers: a1.headers, data: { email: pj.email } });
  const a2 = app('/auth/exchange'), token = (await (await request.post(a2.url, { headers: a2.headers, data: { token: sql(`select data ->> 'token' from app.email_job where code = 'client_sign_in_link' and to_address = '${pj.email}' order by created_at desc limit 1`) } })).json()).data.token as string;
  const up = app(`/v${at}?act=add_file`, token), sendApp = (buffer: Buffer) => request.post(up.url, { headers: up.headers, multipart: { file: { name: 'x.png', mimeType: 'image/png', buffer } } });
  expect(await (await sendApp(PNG)).text()).toContain('file-3.png');
  expect(await (await sendApp(Buffer.from('not a picture'))).text()).toContain('Only a PDF, JPG or PNG file can be used.');
  const fl = app(`/v${at}?act=file`, token), one = (await (await request.post(fl.url, { headers: fl.headers, data: { kind: 'file', id: sql(`select id from app.project_file where project_id = '${pj.id}' and n = 3`), name: `TR-Cu${K()}-file-3.png` } })).json()).data.file as { url: string; mime: string };
  expect([one.mime, (await request.get(one.url)).status(), (await request.get(one.url.replace(/c=[0-9a-f]/, 'c=0').replace('sig=', 'sig=0'))).status()]).toEqual(['image/png', 200, 404]);
  const pdf = sql(`select id from app.project_file where project_id = '${pj.id}' and content_type = 'application/pdf'`);
  const open = (who: string) => page.request.get(`/${who}/files/${pdf}`).then((r) => r.status());
  const got = await page.request.get(`/account/files/${pdf}`);
  expect([got.status(), got.headers()['content-type'], await got.text()]).toEqual([200, 'application/pdf', '%PDF-1.4 brand guide']);
  expect((await request.get(`/account/files/${pdf}`)).status()).toBe(404);
  // another client, and a project of somebody else
  const other = project(`w${K()}`);
  await clientIn(page, other.email, `/account/projects/${other.id}`);
  expect(await open('account')).toBe(404);
  const sent = await page.request.post(`${at}/files`, { multipart: { file: { name: 'a.png', mimeType: 'image/png', buffer: PNG } }, headers: { origin: new URL(page.url()).origin } });
  expect([sent.status(), (await sent.json()).message]).toEqual([422, 'That project was not found.']);
  // the delivery lead: the alert opens the row, the row opens the file
  sql(`update app.alert set snoozed_until = null where code = 'client_file'`);   // the test may run in the quiet hours
  await signIn(page, 'delivery');
  await page.goto('/staff/alerts');
  await page.getByRole('link', { name: new RegExp(`3 files on TR-Cu${K()}`) }).first().click();
  await expect(page).toHaveURL(new RegExp(`${pj.id}#file-`));
  await expect(page.getByTestId('client-files').getByRole('link')).toHaveCount(3);
  await checkPage(page, `/staff/projects/${pj.id}`);
  expect(await open('staff')).toBe(200);
  await signIn(page, 'finance');
  await page.goto(`/staff/projects/${pj.id}`);
  await expect(page.getByTestId('client-files')).toHaveCount(0);
  expect(await open('staff')).toBe(404);
  // an Admin who views the account opens it and sends nothing
  await signIn(page, 'admin');
  await page.goto(`/admin/clients?q=${pj.email}`);
  await page.getByRole('button', { name: `View as ${pj.name}` }).first().click();
  await expect(page.getByTestId('view-as')).toBeVisible();
  expect(await open('account')).toBe(200);
  const viewed = await page.request.post(`${at}/files`, { multipart: { file: { name: 'a.png', mimeType: 'image/png', buffer: PNG } }, headers: { origin: new URL(page.url()).origin } });
  expect([viewed.status(), (await viewed.json()).message]).toEqual([403, 'You are viewing this account as the client sees it. Nothing can be changed here.']);
  await page.goto(at);
  await expect(box.getByRole('button', { name: 'Choose files' })).toBeDisabled();
  await page.getByTestId('view-as').getByRole('button', { name: 'Stop' }).click();
  // the clean-up: an Admin switches it on, the delivery lead is warned, and 14 days later the files are gone for everybody
  sql(`set session_replication_role = replica; update app.project set status = 'closed', closed_at = now() - interval '3 years' where id = '${pj.id}'`);
  const tick = async () => { expect((await request.post('/api/tick?job=project_files', { headers: { authorization: 'Bearer tick-secret-123' } })).ok()).toBe(true); };
  await tick();
  expect(sql(`select count(*) from app.todo where subject = 'files_go:${pj.id}'`), 'off at first').toBe('0');
  await page.goto('/admin/settings?section=files');
  await page.getByLabel("Delete a client's files after the project ends").check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(() => sql(`select value from app.setting where key = 'files.retention_on'`)).toBe('true');
  await checkPage(page, '/admin/settings?section=files');
  await tick();
  expect(await open('staff'), 'warned, not deleted').toBe(200);
  await signIn(page, 'delivery');
  await page.goto('/staff/tasks');
  await expect(page.getByText(`files on TR-Cu${K()} are deleted on`).first()).toBeVisible();
  sql(`update app.project set files_warned_at = now() - interval '15 days' where id = '${pj.id}'`);
  await tick();
  expect(await open('staff')).toBe(404);
  sql(`update app.setting set value = 'false' where key = 'files.retention_on'`);
  await clientIn(page, pj.email, at);
  await expect(page.getByText('3 files were deleted on')).toBeVisible();
  await expect(box).toHaveCount(0);
});

test('Two accounts of one person: an Admin joins them, and the second address signs in only after it confirms', async ({ page, request }) => {
  test.setTimeout(150_000);
  await allStaff(page);
  const a = project(`j${K()}`, 'live', 'Nia North', `North Labs ${K()}`), b = project(`k${K()}`, 'live', 'nia  north', `north labs ${K()}`);
  sql(`insert into app.project_message (project_id, author, body) values ('${b.id}', 'client', 'Words on the second account')`);
  const second = await page.context().browser()!.newContext(), p2 = await second.newPage();
  await clientIn(p2, b.email);
  // Delivery reads the hint on the project, with the address covered and no button
  await signIn(page, 'delivery');
  await page.goto(`/staff/projects/${a.id}`);
  await expect(page.getByText('ask an Admin to join them')).toBeVisible();
  await expect(page.getByText(b.email)).toHaveCount(0);
  await page.goto(`/admin/clients/${a.client}/join`);
  await expect(page.getByText('This account stays')).toHaveCount(0);
  expect(new URL(page.url()).pathname, 'not for Delivery').not.toContain('/admin');
  await signIn(page, 'admin');
  await page.goto(`/admin/clients?history=${a.client}`);
  await checkPage(page, `/admin/clients?history=${a.client}`);
  await page.getByRole('link', { name: 'Join with another account' }).click();
  const moves = page.getByTestId('join-moves');
  await page.getByLabel('Email address of the other account').fill('nobody@example.test');
  await page.getByRole('button', { name: 'Find it' }).click();
  await expect(page.getByTestId('join-block')).toContainText('no open account');
  await page.getByLabel('Email address of the other account').fill(b.email);
  await page.getByRole('button', { name: 'Find it' }).click();
  await expect(moves).toContainText('1 project, 1 proposal, 1 message');
  await checkPage(page, `/admin/clients/${a.client}/join?with=${b.client}`);
  // something moved on since the page was read: it is read again first
  sql(`insert into app.project_message (project_id, author, body) values ('${b.id}', 'client', 'One more')`);
  const sure = page.getByLabel('Both accounts are of the same person');
  await sure.check();
  await page.getByRole('button', { name: 'Join the accounts' }).click();
  await expect(page.getByText('Something changed since you opened the page')).toBeVisible();
  await expect(moves).toContainText('2 messages');
  await sure.check();
  await page.getByRole('button', { name: 'Join the accounts' }).click();
  await expect(page.getByText(`${b.email} (not confirmed yet)`)).toBeVisible();
  // the second account is signed out, and its address gets the confirm link, not a way in
  await p2.goto('/account');
  await expect(p2).toHaveURL(/\/account\/sign-in/);
  const ask = async () => { await p2.goto('/account/sign-in'); await p2.getByLabel('Email address').fill(b.email); await p2.getByRole('button', { name: 'Email me a sign-in link' }).click(); await expect(p2.getByText('a sign-in link is on its way')).toBeVisible(); };
  const links = () => sql(`select count(*) from app.email_job where code = 'client_sign_in_link' and to_address = '${b.email}'`);
  const had = links();
  await ask();
  expect(links(), 'no sign-in link before it is confirmed').toBe(had);
  const t = sql(`select data ->> 'token' from app.email_job where code = 'client_join_confirm' and to_address = '${b.email}' order by created_at desc limit 1`);
  expect(sql(`select count(*) from app.email_job where code = 'client_join_confirm' and to_address = '${b.email}'`)).toBe('2');
  await p2.goto(`/account/join?t=${t}`);
  await checkPage(p2, `/account/join?t=${t}`);
  await p2.getByRole('button', { name: 'Confirm this address' }).click();
  await expect(p2.getByText('From now on you can sign in with this email address too')).toBeVisible();
  await p2.goto(`/account/join?t=${t}`);
  await p2.getByRole('button', { name: 'Confirm this address' }).click();
  await expect(p2.getByText('That link was used already or ran out')).toBeVisible();
  await clientIn(p2, b.email);
  await expect(p2.getByText(`Orbit j${K()}`).first()).toBeVisible();
  await p2.goto(`/account/projects/${b.id}`);
  await expect(p2.getByText('Words on the second account')).toBeVisible();
  await second.close();
  // the first address is told too
  expect(sql(`select count(*) from app.email_job where code = 'client_joined' and to_address = '${a.email}'`)).toBe('1');
  expect((await request.get('/account/join')).status()).toBe(200);
});
