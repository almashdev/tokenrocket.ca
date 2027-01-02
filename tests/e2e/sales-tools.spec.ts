import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { checkPage, freshVisitor, signIn } from './helpers.ts';

test.beforeEach(freshVisitor);

// The sales tools (0164, REQ-158 and REQ-150), each as the person who uses it: what a proposal still misses and its preview, discount codes,
// the pay link and one reminder by Sales, a statement of work signed another way, and new leads offered to one person at a time.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const door = (role: string, name: string, p: object) => sql(`select app.door((select id from app.staff where role = '${role}' and active order by created_at limit 1), 'aal2', 'staff_do', '${name}', '${JSON.stringify(p)}')`);
const key = (n: number) => `8${n}${test.info().project.name.replace(/\D/g, '').slice(0, 4)}`;
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize()!.width}.png`, fullPage: true }); };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

/** A lead that Sales holds, with its enquiry. */
function enquiry(k: string) {
  const email = `st-${k}@example.test`;
  const enq = sql(`with l as (insert into app.lead (form, name, email, project_name, owner_id) select 'contact', 'Vera Visitor', '${email}', 'Vega ${k}', id from app.staff where role = 'sales' and active order by created_at limit 1 returning id, owner_id)
    insert into app.enquiry (number, lead_id, project_name, token_hash, assignee_id) select 'TR-${k}', id, 'Vega ${k}', md5('st${k}') || md5('st${k}e'), owner_id from l returning id`);
  return { enq, email };
}
/** Its proposal at the client: one line of 1,000 and a deposit of half. */
function proposal(k: string) {
  const e = enquiry(k), token = `tok_sales_${k}_000000000000`;
  door('sales', 'proposal_save', { enquiry_id: e.enq, summary: 'Launch the community.', weeks: '4', deposit_pct: '50', lines: [{ name: 'Launch strategy', amount: '1000' }] });
  const id = sql(`select id from app.proposal where enquiry_id = '${e.enq}'`);
  door('sales', 'proposal_send', { id, token, token_sha256: sql(`select encode(sha256('${token}'::bytea), 'hex')`) });
  return { ...e, id, token };
}
const accept = (token: string) => sql(`select app.proposal_accept(encode(sha256('${token}'::bytea), 'hex'), '{"terms":true}') ->> 'project_id'`);

test('Sales see what a proposal still misses, and preview the page of the client without sending it', async ({ page }) => {
  await signIn(page, 'sales');
  const k = key(1), { enq } = enquiry(k), at = `/staff/proposals/${enq}`;
  await page.goto(at);
  const missing = page.getByTestId('missing');
  await expect(missing.getByRole('heading', { name: 'What is still missing' })).toBeVisible();
  await expect(missing.getByRole('link')).toHaveText(['What we will do, in a few sentences', 'A line with a price', 'How many weeks it takes', 'The first milestone']);
  for (const a of await missing.getByRole('link').all()) await expect(page.locator((await a.getAttribute('href'))!)).toHaveCount(1);
  await missing.getByRole('link', { name: 'How many weeks it takes' }).click();
  await expect(page.getByLabel('Weeks in all')).toBeInViewport();
  await page.getByLabel('What we will do (the client reads this first)').fill('Launch the Vega community.');
  await page.getByLabel('Line 1 name').fill('Launch strategy');
  await page.getByLabel('Line 1 price').fill('8000');
  await page.getByRole('button', { name: 'Save the draft' }).click();
  await expect(page.getByText('Draft total: USD 8,000.00')).toBeVisible();
  await expect(missing.getByRole('link')).toHaveText(['How many weeks it takes', 'The first milestone']);
  await shot(page, 'proposal-missing');

  const before = sql(`select (select count(*) from app.email_job) || '/' || (select count(*) from app.notice)`);
  await page.getByRole('link', { name: 'Preview what you saved' }).click();
  await expect(page.getByTestId('preview')).toBeVisible();
  await expect(page.getByText('Launch the Vega community.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept and sign' })).toBeDisabled();
  await checkPage(page, `${at}/preview`);
  await shot(page, 'proposal-preview');
  await page.getByRole('link', { name: 'Back to the proposal' }).click();
  await expect(page).toHaveURL(new RegExp(`${at}$`));
  expect(sql(`select (select count(*) from app.email_job) || '/' || (select count(*) from app.notice)`), 'nobody was written to').toBe(before);
  expect(sql(`select status || '/' || (link_token is null) || '/' || (accepted_at is null) from app.proposal where enquiry_id = '${enq}'`)).toBe('draft/true/true');
  expect(sql(`select (select count(*) from app.visitor_signal where path like '%/preview%') + (select count(*) from app.visit_live where path like '%/preview%')`), 'no view is counted').toBe('0');
  await checkPage(page, at);
  // the preview is for staff who may write this proposal
  await page.context().clearCookies();
  await page.goto(`${at}/preview`);
  await expect(page.getByTestId('preview')).toHaveCount(0);
});

test('an Admin makes codes, Sales put one on, the client types one, and a closed proposal gives it back', async ({ page }) => {
  test.setTimeout(120_000);
  const k = key(2), TEN = `TEN${k}`, CAD = `CAD${k}`;
  await signIn(page, 'sales');
  await page.goto('/staff/discount-codes');
  await expect(page.getByRole('button', { name: 'Make the code' })).toHaveCount(0);
  const first = proposal(k), second = proposal(key(3));

  await signIn(page, 'admin');
  await checkPage(page, '/staff/discount-codes');
  await page.getByLabel('Code', { exact: true }).fill(TEN);
  await page.getByLabel('Percent off').fill('10');
  await page.getByLabel('Times in all').fill('1');
  await page.getByRole('button', { name: 'Make the code' }).click();
  await expect(page.locator(`#${TEN}`)).toContainText('10% off');
  await page.getByLabel('Code', { exact: true }).fill(CAD);
  await page.getByLabel('Or CAD off').fill('50');
  await page.getByRole('button', { name: 'Make the code' }).click();
  await expect(page.locator(`#${CAD}`)).toContainText('CAD 50.00 off');
  await expect(page.locator(`#${CAD}`)).not.toContainText('USD');

  await signIn(page, 'sales');
  const at = `/staff/proposals/${first.enq}`;
  await page.goto(at);
  await page.getByLabel('Code', { exact: true }).fill(CAD);
  await page.getByRole('button', { name: 'Put it on this proposal' }).click();
  await expect(page.getByRole('alert').filter({ hasText: CAD }).first()).toBeVisible();   // the wrong currency
  await page.getByLabel('Code', { exact: true }).fill(TEN.toLowerCase());
  await page.getByRole('button', { name: 'Put it on this proposal' }).click();
  await expect(page.getByText(`The code ${TEN} takes USD 100.00 off.`).first()).toBeVisible();
  await checkPage(page, at);
  await shot(page, 'proposal-code');

  // another client types the used code, and then it is free again
  await page.context().clearCookies();
  await page.goto(`/proposal/${second.token}`);
  await page.getByText('I have a discount code').click();
  await page.getByLabel('Your code').fill(TEN);
  await page.getByRole('button', { name: 'Use the code' }).click();
  await expect(page.getByText(`The code ${TEN} was already used.`)).toBeVisible();
  await expect(page.getByLabel('Your code')).toHaveValue(TEN);
  await shot(page, 'client-code-refused');
  door('sales', 'proposal_withdraw', { id: first.id });
  await page.getByRole('button', { name: 'Use the code' }).click();
  await expect(page.getByTestId('discount')).toContainText('-USD 100.00');
  await expect(page.getByText('USD 900.00').first()).toBeVisible();
  await checkPage(page, `/proposal/${second.token}`);
  await shot(page, 'client-code');
  expect(sql(`select discount_cents || '/' || total_cents from app.proposal where id = '${second.id}'`)).toBe('10000/90000');

  await signIn(page, 'sales');
  await checkPage(page, '/staff/discount-codes');
  await expect(page.locator(`#${TEN}`)).toContainText('used up');
  await expect(page.locator(`#${TEN}`)).toContainText('Given back');
  await expect(page.locator(`#${TEN}`)).toContainText('put on by the client');
  await shot(page, 'discount-codes');
});

test('Sales copy the pay link and send one reminder, and a refusal ends the reminders', async ({ page, browser }) => {
  await signIn(page, 'finance');
  await signIn(page, 'sales');
  const p = proposal(key(4)), id = accept(p.token), at = `/staff/projects/${id}`;
  sql(`update app.project set signed_at = now(), status = 'signed' where id = '${id}'`);
  const no = sql(`select number from app.invoice where project_id = '${id}' and status = 'open'`);
  await checkPage(page, at);
  await expect(page.getByRole('button', { name: 'Void' })).toHaveCount(0);
  await expect(page.getByLabel(/^Transaction|^Amount received/)).toHaveCount(0);   // Sales record no money
  await page.getByRole('button', { name: 'Get the pay link' }).click();
  const link = page.getByText(/\/pay\/[\w-]{20,}/);
  await expect(link).toBeVisible();
  const url = /https?:\/\/\S+\/pay\/[\w-]+/.exec(await link.innerText())![0];
  const client = await (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();
  await client.goto(new URL(url).pathname);
  await expect(client.getByText('USD 500.00').first()).toBeVisible();
  await client.context().close();
  await shot(page, 'project-collect');

  const reminders = () => sql(`select count(*) from app.email_job where code = 'payment_reminder' and to_address = '${p.email}'`);
  const day = sql(`select app._client_hours(now())`) === 't';   // the run may be at night, when no reminder goes out
  await page.getByRole('button', { name: 'Send a payment reminder' }).click();
  if (day) {
    await expect.poll(reminders).toBe('1');
    await page.getByRole('button', { name: 'Send a payment reminder' }).click();
    await expect(page.getByText('This client already got a reminder today. One a day is the most.')).toBeVisible();
  } else await expect(page.getByText('Reminders go out between 9:00 and 19:00, Toronto time. Try again then.')).toBeVisible();
  expect(reminders()).toBe(day ? '1' : '0');

  await page.getByText('They will not pay, or dispute it').click();
  await page.getByLabel(`What happened with ${no}`).selectOption('disputed');
  await page.getByLabel(`What the client said about ${no}`).fill('The first plan is not done.');
  await page.getByRole('button', { name: 'Stop the reminders and tell Finance' }).click();
  await expect(page.getByText(/The client disputes this invoice\. No reminder goes out\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send a payment reminder' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Allow reminders again' })).toHaveCount(0);
  await checkPage(page, at);
  await shot(page, 'project-stopped');
  await signIn(page, 'finance');
  await page.goto(at);
  await page.getByLabel(`What changed on ${no}`).fill('The plan is with them now.');
  await page.getByRole('button', { name: 'Allow reminders again' }).click();
  await expect(page.getByText(/No reminder goes out\./)).toHaveCount(0);
  await expect.poll(() => sql(`select count(*) from app.invoice_stop s join app.invoice i on i.id = s.invoice_id where i.number = '${no}' and s.ended_at is null`)).toBe('0');
});

test('an Admin marks a statement of work as signed another way, and the client sees it as signed', async ({ page }) => {
  await signIn(page, 'sales');
  const p = proposal(key(5)), at = `/staff/proposals/${p.enq}`;
  await page.goto(at);
  await expect(page.getByText('The client signed it another way')).toHaveCount(0);
  await signIn(page, 'admin');
  await page.goto(at);
  await page.getByText('The client signed it another way').click();
  await page.getByLabel('Day it was signed').fill(sql(`select (now() at time zone 'America/Toronto')::date`));
  await page.getByLabel('Why it was signed another way').fill('Signed on paper at their office.');
  await page.getByLabel('Signed copy, a PDF up to 20 MB').setInputFiles({ name: 'signed.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') });
  await page.getByRole('button', { name: 'Mark it as signed' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'PDF' }).first()).toBeVisible();
  await shot(page, 'signed-refused');
  await page.goto(at);
  await page.getByText('The client signed it another way').click();
  await page.getByLabel('Day it was signed').fill(sql(`select (now() at time zone 'America/Toronto')::date`));
  await page.getByLabel('Why it was signed another way').fill('Signed on paper at their office.');
  await page.getByLabel('Signed copy, a PDF up to 20 MB').setInputFiles({ name: 'signed.pdf', mimeType: 'application/pdf', buffer: PDF });
  await page.getByRole('button', { name: 'Mark it as signed' }).click();
  await expect(page.getByRole('link', { name: 'Open the project' })).toBeVisible();
  const id = sql(`select id from app.project where proposal_id = '${p.id}'`);
  await checkPage(page, `/staff/projects/${id}`);
  await expect(page.getByText(/Signed on paper at their office\./).first()).toBeVisible();
  await shot(page, 'project-signed-outside');
  const doc = await page.request.get(`/staff/documents/${sql(`select signed_outside_doc from app.project where id = '${id}'`)}`);
  expect((await doc.body()).subarray(0, 5).toString()).toBe('%PDF-');
  expect(sql(`select count(*) from app.audit_log where action like '%signed%' and detail::text like '%Signed on paper%'`)).not.toBe('0');
  await page.context().clearCookies();
  await checkPage(page, `/proposal/${p.token}`);
  await expect(page.getByRole('button', { name: 'Accept and sign' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pay USD 500.00 in crypto' })).toBeVisible();
  await shot(page, 'client-signed-outside');
});

test('with waves on, a new lead is offered to one person in Sales, and a claim ends it', async ({ page, request }) => {
  const tag = test.info().project.name, name = `Wave ${tag}`;
  await signIn(page, 'sales');
  await signIn(page, 'admin');
  sql(`insert into app.alert_prefs (staff_id, quiet_on) select id, false from app.staff where role = 'sales' on conflict (staff_id) do update set quiet_on = false`);   // the run may be at night
  const turn = async (on: boolean) => {
    await page.goto('/admin/settings?section=leads');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Offer a new lead to one person in Sales at a time').setChecked(on);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect.poll(() => sql(`select value from app.setting where key = 'leads.waves_on'`)).toBe(String(on));
  };
  expect(sql(`select value from app.setting where key = 'leads.waves_on'`), 'off until an Admin switches it on').toBe('false');
  try {
    await turn(true);
    const r = await request.post('/api/capture', { data: { name: 'Willa Wave', email: `wave-${tag}@example.test`, project_name: name, stage: 'pre-launch', budget_band: '25k-50k', form: 'contact' }, headers: { origin: new URL(test.info().project.use.baseURL!).origin } });
    expect(r.ok()).toBeTruthy();
    const lead = sql(`select id from app.lead where email = 'wave-${tag}@example.test'`);
    const tick = () => request.post('/api/tick', { headers: { authorization: 'Bearer tick-secret-123' } });
    expect((await tick()).ok()).toBeTruthy(); expect((await tick()).ok()).toBeTruthy();
    expect(sql(`select (select count(*) from app.lead_offer where lead_id = '${lead}' and ended_at is null) || '/' || (select count(*) from app.alert where url = '/staff/leads/${lead}')`), 'one offer and one alert, whatever the number of runs').toBe('1/1');

    await signIn(page, 'sales');
    await checkPage(page, '/staff/leads?tab=pool');
    const offer = page.getByText(/Offered to you until/).filter({ visible: true }).first();
    await expect(offer).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Who new leads are offered to' })).toBeVisible();
    await shot(page, 'leads-pool');
    await page.goto(`/staff/leads/${lead}`);
    await expect(page.getByText(/Offered to you until/)).toBeVisible();
    await shot(page, 'lead-offer');
    await page.getByRole('button', { name: 'Claim', exact: false }).first().click();
    await expect(page.getByText(/Offered to you until/)).toHaveCount(0);
    expect(sql(`select result from app.lead_offer where lead_id = '${lead}'`)).toBe('claimed');

    // away: nobody is offered a lead on a day off, so the next one goes to everyone
    await page.goto('/staff/leads?tab=pool');
    await page.getByLabel('Last day away for Sales Tester').fill(sql(`select (now() at time zone 'America/Toronto')::date + 1`));
    await page.getByRole('button', { name: 'Sales Tester is away' }).click();
    await expect(page.getByRole('button', { name: 'Sales Tester is back' })).toBeVisible();
    await shot(page, 'leads-away');
    expect(sql(`select app.lead_free(id) from app.staff where name = 'Sales Tester'`)).toBe('f');
    await page.getByRole('button', { name: 'Sales Tester is back' }).click();
    await expect(page.getByRole('button', { name: 'Sales Tester is away' })).toBeVisible();
  } finally {
    await signIn(page, 'admin');
    await turn(false);
    sql(`delete from app.alert_prefs where staff_id in (select id from app.staff where role = 'sales')`);
  }
});
