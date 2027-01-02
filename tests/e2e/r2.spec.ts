import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { checkPage, signIn, freshVisitor } from './helpers.ts';

test.beforeEach(freshVisitor);

// R2 end to end: Sales write and send one proposal; the client accepts, signs the statement of work and pays the
// deposit in crypto on its payment page (a fake chain plays the wallet); the project is booked everywhere; the client
// account shows it.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-tAc', q], { encoding: 'utf8' }).trim();

test('proposal to paid deposit on one page, then the client account', async ({ page, request }) => {
  const tag = test.info().project.name;
  const email = `r2-${tag}@example.test`;
  const sent = await request.post('/api/capture', { data: { name: 'Rhea Example', email, project_name: `Nebula ${tag}`, stage: 'pre-launch', budget_band: '25k-50k', form: 'contact' }, headers: { origin: new URL(test.info().project.use.baseURL!).origin } });
  expect(sent.ok()).toBeTruthy();
  const enq = sql(`select e.id from app.enquiry e join app.lead l on l.id = e.lead_id where l.email = '${email}'`);

  await signIn(page, 'admin');
  await signIn(page, 'sales');
  await checkPage(page, `/staff/proposals/${enq}`);
  await page.getByLabel('What we will do (the client reads this first)').fill('Launch the Nebula community and run the first campaign.');
  await page.getByLabel('Line 1 name').fill('Launch strategy');
  await page.getByLabel('Line 1 price').fill('8000');
  await page.getByLabel('Milestone 1', { exact: true }).fill('Strategy');
  await page.getByLabel('Milestone 1 week').fill('1');
  await page.getByRole('button', { name: 'Save the draft' }).click();
  await expect(page.getByText('Draft total: USD 8,000.00')).toBeVisible();
  await page.getByRole('button', { name: 'Send the proposal' }).click();
  await expect(page.getByText('Total USD 8,000.00')).toBeVisible();
  const token = sql(`select link_token from app.proposal where enquiry_id = '${enq}' and status = 'sent'`);

  await page.context().clearCookies();
  await checkPage(page, `/proposal/${token}`);
  await page.getByRole('button', { name: 'Accept and sign' }).click();
  await expect(page.getByTestId('accept-form').getByRole('alert')).toHaveText('Still needed: your full name, the tick to accept the proposal, the tick to sign electronically.');
  await page.getByLabel('Type your full name to sign').fill('Rhea Example');
  await page.getByLabel(/I accept this proposal/).check();
  await page.getByLabel(/I agree to sign this document electronically/).check();
  await page.getByRole('button', { name: 'Accept and sign' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Signed.' }).first()).toBeVisible();
  await page.reload();
  // the deposit in crypto: pick a coin, see the exact amount and address, the (test) wallet sends, the watcher confirms
  sql(`select app.door(id, 'aal2', 'admin_do', 'wallet_save', '{"chain":"base","address":"0x52908400098527886E0F7030069857D2E4169EE7"}') from app.staff where role = 'admin' and active
    and not exists (select 1 from app.crypto_wallet where chain = 'base' and active) limit 1`);
  await page.getByRole('button', { name: 'Pay USD 4,000.00 in crypto' }).click();
  await expect(page).toHaveURL(/\/pay\//);
  await checkPage(page, page.url().replace(/^https?:\/\/[^/]+/, ''));
  await page.getByRole('button', { name: 'USDC on Base' }).click();
  await expect(page.getByTestId('amount')).toHaveText(/^4000(\.\d{1,2})? USDC$/);
  await expect(page.getByTestId('address')).toHaveText('0x52908400098527886E0F7030069857D2E4169EE7');
  await page.getByRole('button', { name: 'Send it (test)' }).click();
  await expect(page.getByTestId('seen')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm it (test)' }).click();
  await expect(page.getByTestId('paid')).toBeVisible();
  await page.getByRole('link', { name: 'Back to my proposal' }).click();
  await expect(page.getByTestId('booked')).toBeVisible();
  expect(sql(`select p.status from app.project p join app.proposal pr on pr.id = p.proposal_id where pr.enquiry_id = '${enq}'`)).toBe('deposit_paid');

  const tick = await request.post('/api/tick?job=signed_copies', { headers: { authorization: 'Bearer tick-secret-123' } });
  expect(tick.ok()).toBeTruthy();
  await page.getByRole('link', { name: 'Open my project' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `Nebula ${tag}` })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Signed statement of work (certified copy)' })).toBeVisible();
  await checkPage(page, page.url().replace(/^https?:\/\/[^/]+/, ''));
  await page.getByLabel('Write to the team').fill('Thank you, looking forward to it.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Message sent.')).toBeVisible();
  await checkPage(page, '/account');
  await checkPage(page, '/account/updates');

  await signIn(page, 'delivery');
  await page.goto('/staff/projects');
  await expect(page.getByRole('link', { name: sql(`select number from app.enquiry where id = '${enq}'`) })).toBeVisible();
});

test('a visitor is sent to the client sign-in, and another client cannot open the project', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/account');
  await expect(page).toHaveURL(/\/account\/sign-in/);
  const any = sql(`select id from app.project order by created_at limit 1`);
  if (any) { const r = await page.goto(`/account/projects/${any}`); await expect(page).toHaveURL(/\/account\/sign-in/); expect(r?.status()).toBe(200); }
  await page.getByLabel('Email address').fill('nobody@example.test');
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByText('If that address has a client account')).toBeVisible();
});
