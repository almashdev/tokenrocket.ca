import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { checkPage, freshVisitor, noOverflow, signIn } from './helpers.ts';

test.beforeEach(freshVisitor);

// What the client owes (REQ-112): a sent proposal changed on its own link, a change without an email, a closed proposal that can be asked
// for again, one list of open amounts, a price that goes down, and a payment page that never asks for an old amount.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const door = (role: string, call: string, name: string, p: object) => sql(`select app.door((select id from app.staff where role = '${role}' and active order by created_at limit 1), 'aal2', '${call}', '${name}', '${JSON.stringify(p)}')`);
const path = (page: Page) => page.url().replace(/^https?:\/\/[^/]+/, '');
const key = (n: number) => `${n}${test.info().project.name.replace(/\D/g, '').slice(0, 4)}`;
/** SHOTS=<folder> keeps a picture of each page on the way. */
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize()!.width}.png`, fullPage: true }); };

/** A proposal with the client: one line of 1,000 and a deposit of half. */
function proposal(k: string) {
  const n = `TR-${k}`, email = `ow-${k}@example.test`, token = `tok_owed_${k}_0000000000000`;
  const enq = sql(`with l as (insert into app.lead (form, name, email, project_name) values ('contact', 'Cleo Client', '${email}', 'Comet ${k}') returning id)
    insert into app.enquiry (number, lead_id, project_name, token_hash) select '${n}', id, 'Comet ${k}', md5('${k}') || md5('${k}e') from l returning id`);
  door('admin', 'staff_do', 'proposal_save', { enquiry_id: enq, summary: 'Launch the community.', deposit_pct: '50', lines: [{ name: 'Launch strategy', amount: '1000' }] });
  door('admin', 'staff_do', 'proposal_send', { id: sql(`select id from app.proposal where enquiry_id = '${enq}'`), token, token_sha256: sql(`select encode(sha256('${token}'::bytea), 'hex')`) });
  return { enq, email, token };
}
/** The same proposal accepted, signed and with its deposit still open. */
function booked(k: string) {
  const p = proposal(k);
  const id = sql(`select app.proposal_accept(encode(sha256('${p.token}'::bytea), 'hex'), '{"terms":true}') ->> 'project_id'`);
  sql(`update app.project set signed_at = now(), status = 'signed' where id = '${id}'`);
  sql(`update app.client set activated_at = now(), terms_version = app.setting_text('billing.terms_version'), terms_accepted_at = now() where email = '${p.email}'`);
  return { ...p, id };
}
async function clientIn(page: Page, email: string, to: string) {
  await page.context().clearCookies();
  await page.goto(to);
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByText('a sign-in link is on its way')).toBeVisible();
  await page.goto(`/account/verify?t=${sql(`select data ->> 'token' from app.email_job where code = 'client_sign_in_link' and to_address = '${email}' order by created_at desc limit 1`)}`);
  await page.getByRole('button', { name: 'Sign in now' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('a sent proposal: changed on its link, an old page cannot sign, saved without an email, closed and asked for again', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page, 'admin');
  const p = proposal(key(3)), staff = `/staff/proposals/${p.enq}`;
  // the client has the first version open
  const client = await (await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: page.viewportSize() })).newPage();
  await client.goto(`/proposal/${p.token}`);
  await expect(client.getByTestId('glance')).toContainText('USD 1,000.00');

  await page.goto(staff);
  await expect(page.getByRole('heading', { name: 'Change the proposal' })).toBeVisible();
  await page.getByLabel('Line 2 name').fill('Second call');
  await page.getByLabel('Line 2 price').fill('250');
  await page.getByLabel('Message to the client (goes in the email)').fill('We added the second call.');
  await expect(page.getByLabel('Tell the client by email')).toBeChecked();
  await checkPage(page, staff);
  await page.getByLabel('Line 2 name').fill('Second call');
  await page.getByLabel('Line 2 price').fill('250');
  await page.getByLabel('Message to the client (goes in the email)').fill('We added the second call.');
  await shot(page, 'staff-proposal-change');
  await page.getByRole('button', { name: 'Save the new version' }).click();
  await expect(page.getByText('Total USD 1,250.00')).toBeVisible();
  expect(sql(`select data ->> 'message' from app.email_job where code = 'proposal_updated' and to_address = '${p.email}'`)).toBe('We added the second call.');

  await client.getByLabel('Type your full name to sign').fill('Cleo Client');
  await client.getByLabel(/I accept this proposal/).check();
  await client.getByLabel(/I agree to sign this document electronically/).check();
  await client.getByRole('button', { name: 'Accept and sign' }).click();
  await expect(client.getByText('This proposal changed while the page was open.')).toBeVisible();
  await expect(client.getByTestId('glance')).toContainText('USD 1,250.00');
  expect(sql(`select count(*) from app.project where enquiry_id = '${p.enq}'`)).toBe('0');
  await shot(client, 'proposal-new-version');

  // a small correction without an email, then the email on purpose
  await page.getByLabel('Line 2 price').fill('240');
  await page.getByLabel('Tell the client by email').uncheck();
  await page.getByRole('button', { name: 'Save the new version' }).click();
  await expect(page.getByTestId('not-emailed')).toBeVisible();
  expect(sql(`select count(*) from app.email_job where code = 'proposal_updated' and to_address = '${p.email}'`)).toBe('1');
  await noOverflow(page);
  await shot(page, 'staff-proposal-not-emailed');
  await page.getByRole('button', { name: 'Email it now' }).click();
  await expect(page.getByTestId('not-emailed')).toHaveCount(0);
  expect(sql(`select count(*) from app.email_job where code = 'proposal_updated' and to_address = '${p.email}'`)).toBe('2');

  door('admin', 'staff_do', 'proposal_withdraw', { id: sql(`select id from app.proposal where enquiry_id = '${p.enq}'`) });
  await checkPage(client, `/proposal/${p.token}`);
  await expect(client.getByTestId('shut')).toContainText('We withdrew this proposal');
  await shot(client, 'proposal-closed');
  await client.getByRole('button', { name: 'Ask for a fresh proposal' }).click();
  await expect(client.getByText('We have your request.')).toBeVisible();
  await shot(client, 'proposal-asked');
  expect(sql(`select count(*) from app.todo where subject = 'proposal_asked:${p.enq}' and done_at is null`)).toBe('1');
  await client.context().close();
});

test('still to pay: every open amount with its button, a part payment, a lower price, and never an old amount', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page, 'admin');
  sql(`select app.door(id, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7"}') from app.staff where role = 'admin' and active and not exists (select 1 from app.crypto_wallet where chain = 'base' and active) limit 1`);
  sql(`update app.crypto_quote set status = 'lapsed' where status in ('open', 'seen', 'underpaid', 'expired', 'replaced')`);
  const p = booked(key(4)), home = `/account/projects/${p.id}`;
  sql(`select app.invoice_add('${p.id}', 'other', 'Extra work', 20000)`);
  sql(`update app.invoice set due_on = current_date - 3 where project_id = '${p.id}' and kind = 'other'`);
  const deposit = `(select id from app.invoice where project_id = '${p.id}' and kind = 'deposit')`;
  const endOlder = () => sql(`update app.crypto_quote set status = 'lapsed' where status <> 'open' and invoice_id = ${deposit}`);

  await clientIn(page, p.email, '/account');
  const owed = page.getByTestId('owed');
  await expect(owed.getByTestId('owed-total')).toHaveText('Total USD 700.00');
  await expect(owed.getByText(/^Overdue since/)).toBeVisible();
  await checkPage(page, '/account');
  await shot(page, 'account-still-to-pay');
  await checkPage(page, home);
  await expect(page.getByTestId('money')).toContainText('Still to pay now');
  await shot(page, 'project-still-to-pay');

  // the amount moves while the payment page is open: a payment by hand. The old coin amount goes, one press gives the rest.
  await owed.getByRole('button', { name: 'Pay USD 500.00' }).click();
  await expect(page).toHaveURL(/\/pay\//);
  const pay = path(page);
  await page.getByRole('button', { name: 'USDC on Base' }).click();
  await expect(page.getByTestId('amount')).toHaveText(/^500(\.\d{1,2})? USDC$/);
  door('admin', 'staff_do', 'invoice_record_payment', { invoice_id: sql(`select ${deposit}`), asset_code: 'usdc-base', amount: '200', tx_hash: `0x${sql(`select md5('${p.id}') || md5('x${p.id}')`)}` });
  await checkPage(page, pay);
  await expect(page.getByTestId('moved')).toBeVisible();
  await expect(page.getByTestId('address')).toHaveCount(0);
  await shot(page, 'pay-amount-moved');
  await page.getByRole('button', { name: 'Get a fresh amount in USDC on Base' }).click();
  await expect(page.getByTestId('amount')).toHaveText(/^300(\.\d{1,2})? USDC$/);
  // an older amount is still watched, so half of the new one would fit both and wait for Finance (58_owed.sql, 14_crypto.sql): its time ends here
  endOlder();
  // half arrives: the rest in one press; then twice as much as asked
  await page.getByRole('button', { name: 'Send half (test)' }).click();
  await expect(page.getByRole('heading', { name: 'Your transfer is on its way' })).toBeVisible();
  await shot(page, 'pay-on-its-way');
  await page.goto('/account');
  await expect(owed.getByText(/We see your transfer of 150.* USDC on Base/)).toBeVisible();
  await expect(owed.getByRole('button', { name: /^Pay USD 300/ })).toHaveCount(0);
  await shot(page, 'account-on-its-way');
  await page.goto(pay);
  await page.getByRole('button', { name: 'Confirm it (test)' }).click();
  await expect(page.getByTestId('underpaid')).toBeVisible();
  await shot(page, 'pay-underpaid');
  await page.getByRole('button', { name: 'Pay the rest in USDC on Base' }).click();
  await expect(page.getByTestId('amount')).toHaveText(/^1(49|50)(\.\d{1,2})? USDC$/);
  endOlder();
  await page.getByRole('button', { name: 'Send double (test)' }).click();
  await page.getByRole('button', { name: 'Confirm it (test)' }).click();
  await expect(page.getByTestId('paid')).toBeVisible();
  await expect(page.getByTestId('extra')).toContainText('more than the');
  await shot(page, 'pay-overpaid');
  expect(sql(`select paid_cents = total_cents from app.invoice where id = ${deposit}`)).toBe('t');

  // staff lower the price by more than is open: the client accepts, and what goes back is one to-do
  const staff = await (await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: page.viewportSize() })).newPage();
  await signIn(staff, 'admin');
  await staff.goto(`/staff/projects/${p.id}`);
  await staff.getByLabel('Propose a change').fill('Drop the videos');
  await staff.getByLabel('Price before tax (a minus lowers the price)').last().fill('-800');
  await staff.getByRole('button', { name: 'Send to the client' }).click();
  await expect(staff.getByText(/USD 800.00 less, before tax/)).toBeVisible();
  await noOverflow(staff);
  await page.goto(home);
  await page.getByRole('button', { name: 'Accept the change' }).click();
  await expect(page.getByTestId('money')).toContainText('Going back to you');
  await expect(page.getByTestId('money')).toContainText('USD 400.00');
  await expect(page.getByTestId('owed')).toHaveCount(0);
  await shot(page, 'project-price-down');
  expect(sql(`select title from app.todo where subject = 'credit_back:${p.id}' and done_at is null`)).toContain('Send back USD 100.00');
  await checkPage(staff, `/staff/projects/${p.id}`);
  await expect(staff.getByTestId('credit-back')).toContainText('USD 100.00');
  await shot(staff, 'staff-project-price-down');
  // the refund says what it is for, and it goes to the approvals
  const refund = staff.locator('form', { has: staff.getByLabel('What the refund is for') }).first();
  await refund.getByLabel('Refund amount').fill('100');
  await refund.getByLabel(/^The client's .* address$/).fill('0x00000000000000000000000000000000000000c1');
  await refund.getByLabel('What the refund is for').selectOption('true');
  await refund.getByLabel('Why the refund').fill('Lower price');
  await refund.getByRole('button', { name: 'Ask for refund' }).click();
  await expect(staff.getByTestId('credit-back')).toHaveCount(0);
  await expect.poll(() => sql(`select credit_cents from app.refund_ask where project_id = '${p.id}'`)).toBe('10000');
  await checkPage(staff, '/staff/approvals');
  // voiding an invoice a lower price sits on: the answer names what moved to the rest of the project
  const extra = sql(`select app.invoice_add('${p.id}', 'other', 'A banner', 10000)`);
  sql(`select app.invoice_lower('${extra}', 2000)`);
  await staff.goto(`/staff/projects/${p.id}`);
  const no = sql(`select number from app.invoice where id = '${extra}'`);
  await staff.getByLabel(`Why ${no} is voided`).fill('No banner');
  await staff.locator('form', { has: staff.getByLabel(`Why ${no} is voided`) }).getByRole('button', { name: 'Void' }).click();
  await expect(staff.getByText(/USD 20.00 before tax of a lower price was on this invoice/)).toBeVisible();
  await noOverflow(staff);
  await shot(staff, 'staff-void-answer');
  await staff.context().close();
});
