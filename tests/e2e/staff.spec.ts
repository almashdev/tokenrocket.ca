import { expect, test } from '@playwright/test';
import { ADMIN_PAGES, MONEY_PAGES, SALES_PAGES, STAFF_PAGES, checkPage, signIn } from './helpers.ts';

// The crawl as every role: each role opens every page its menu offers; pages outside its menu send it away.
const ROLES = ['admin', 'sales', 'delivery', 'finance'] as const;
for (const role of ROLES) {
  test(`crawl as ${role}`, async ({ page }) => {
    test.setTimeout(120_000)   // every page of the role's menu with axe: the Admin menu has 23 pages since R2
    await signIn(page, role);
    const mine = [...STAFF_PAGES, ...(role === 'admin' || role === 'sales' ? SALES_PAGES : []), ...(role === 'admin' || role === 'finance' ? MONEY_PAGES : []), ...(role === 'admin' ? ADMIN_PAGES : [])];
    for (const path of mine) await checkPage(page, path);
    if (role !== 'admin') { await page.goto('/admin/settings'); await expect(page).toHaveURL(/\/staff$/); }
    const menu = await page.locator('nav[aria-label="Portal"] a').allTextContents();
    expect(menu.includes('Settings')).toBe(role === 'admin');
    expect(menu.includes('Leads')).toBe(role === 'admin' || role === 'sales');
  });
}

test('a visitor is sent to sign-in, and crawlers never see the portal', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/staff');
  await expect(page).toHaveURL(/\/sign-in/);
});

test('Sales: claim a lead, see its details in full, add a note, set quiet hours', async ({ page, request }) => {
  const tag = test.info().project.name;
  const sent = await request.post('/api/capture', { data: { name: 'Lee Example', email: `lee-${tag}@example.test`, project_name: `Comet ${tag}`, stage: 'idea', budget_band: '10k-25k', form: 'contact' }, headers: { origin: new URL(test.info().project.use.baseURL!).origin } });
  expect(sent.ok()).toBeTruthy();
  await signIn(page, 'sales');
  await page.goto('/staff/leads');
  await page.getByRole('link', { name: `Comet ${tag}` }).first().click();
  await expect(page.getByText(`l***@example.test`)).toBeVisible();
  await page.getByRole('button', { name: 'Claim this lead' }).click();
  await expect(page.getByText(`lee-${tag}@example.test`, { exact: true })).toBeVisible();
  await page.getByLabel('Note', { exact: true }).fill('Called, proposal next week');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('Called, proposal next week')).toBeVisible();
  await page.goto('/staff/alerts');
  await page.getByLabel('From').selectOption('1320');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  await expect(page.getByLabel('From')).toHaveValue('1320');
});

test('Admin: add and remove a redirect; a chain is refused in plain words', async ({ page }) => {
  const from = `/old-${test.info().project.name}`;
  await signIn(page, 'admin');
  await page.goto('/admin/redirects');
  await page.getByRole('textbox', { name: 'Old address' }).fill(from);
  await page.getByRole('textbox', { name: 'Goes to' }).fill('/services');
  await page.getByRole('button', { name: 'Save redirect' }).click();
  await expect(page.getByRole('cell', { name: from, exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Old address' }).fill('/older-still');
  await page.getByRole('textbox', { name: 'Goes to' }).fill(from);
  await page.getByRole('button', { name: 'Save redirect' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'itself redirected' })).toBeVisible();
  await page.getByRole('button', { name: `Remove the redirect from ${from}` }).click();
  await expect(page.getByRole('cell', { name: from, exact: true })).toHaveCount(0);
});

test('Admin: connect Search Console (fixtures), sync on the tick, see coverage and the pages worth writing again', async ({ page, request }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/seo');
  if (await page.getByRole('button', { name: 'Connect Search Console' }).count()) await page.getByRole('button', { name: 'Connect Search Console' }).click();
  await expect(page.getByText('connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sync on the next tick' }).click();
  expect((await request.post('/api/tick?job=search_console', { headers: { authorization: 'Bearer tick-secret-123' } })).ok()).toBeTruthy();
  await page.goto('/admin/seo');
  await expect(page.getByText('These are test fixtures')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'web3 growth agency' })).toBeVisible();
  await expect(page.getByText('Close to page one').first()).toBeVisible();
});

test('the visitor map lists the countries of recent visits', async ({ page, request }) => {
  const origin = new URL(test.info().project.use.baseURL!).origin;
  await request.post('/api/t', { data: { sid: crypto.randomUUID(), vid: crypto.randomUUID(), consent: 'analytics', landing: '/', events: [{ k: 'page_view', path: '/' }] }, headers: { origin, 'cf-ipcountry': 'NZ' } });
  await signIn(page, 'sales');
  await page.goto('/staff/visitors');
  await expect(page.getByRole('img', { name: /Visitor map/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'New Zealand' })).toBeVisible();
});
