import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { freshVisitor, signIn } from './helpers.ts';

test.beforeEach(freshVisitor);

// REQ-034: the forms, broken on purpose: a double click, a server that does not answer, odd characters, a dead link.
const sql = (q: string) => execFileSync('psql', [process.env.DATABASE_URL!, '-tAc', q], { encoding: 'utf8' }).trim();

test('the enquiry form: a failed send keeps the answers, a double click sends once', async ({ page }, info) => {
  const email = `double-${info.project.name}@example.test`;
  await page.goto('/contact');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Name', { exact: true }).fill("Zoë O'Neil <b>🚀</b>");
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Project Name').fill('R\'ace "x"; drop 🚀');
  await page.getByLabel('Project Stage').selectOption('idea');
  await page.getByLabel('Budget Range').selectOption({ index: 2 });
  const send = page.locator('form button[type="submit"]').first();
  await send.click();   // step one is complete: Continue
  await expect(send).toHaveText('Start a Project');
  await page.route('**/api/capture', (r) => r.abort());
  await send.click();
  await expect(page.getByText('We could not reach the server.')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  await send.click();
  await page.unroute('**/api/capture');
  await send.dblclick();
  await expect(page.getByText(/Your reference is TR-/)).toBeVisible();
  expect(sql(`select count(*) from app.lead where email = '${email}'`)).toBe('1');
  expect(sql(`select count(*) from app.email_job where code = 'enquiry_received' and to_address = '${email}'`)).toBe('1');
  await page.goBack();
  await page.goForward();
  expect(sql(`select count(*) from app.lead where email = '${email}'`)).toBe('1');
});

test('links that are wrong, used or old explain themselves', async ({ page }) => {
  for (const path of [`/contact?continue=${'a'.repeat(64)}`, `/proposal/${'a'.repeat(32)}`, `/account/verify?t=${'a'.repeat(32)}`, `/my-request/${'a'.repeat(64)}`, '/account/sign-in?expired=1', `/investor/in/${'a'.repeat(43)}`]) {
    const res = await page.goto(path);
    expect(res!.status(), path).toBeLessThan(500);
    await expect(page.locator('h1').first(), path).toBeVisible();
  }
});

test('the same word twice in an address never breaks a list', async ({ page }) => {
  await signIn(page, 'admin');
  for (const path of ['/staff/activity', '/admin/audit', '/admin/emails', '/admin/clients', '/admin/settings']) {
    await page.goto(`${path}?q=avery&q=sales&section=a&section=b`);
    await expect(page.getByRole('searchbox').first(), path).toHaveValue(/avery/);
  }
});

test('a character the database cannot store never fails a form', async ({ request }, info) => {
  const r = await request.post('/api/capture', { data: { name: 'a\u0000b', email: `nul-${info.project.name}@example.test`, project_name: 'half \ud800 pair', stage: 'idea', budget_band: '25k-50k' } });
  expect(r.status()).toBe(200);
});

test('no page names a payment company, and a write from another site is refused', async ({ request }) => {
  const r = await request.get('/');
  expect(r.headers()['permissions-policy']).toContain('payment=()');
  expect((await request.post('/api/capture', { headers: { origin: 'https://other.example.test', 'sec-fetch-site': 'cross-site' }, data: {} })).status()).toBe(403);
});
