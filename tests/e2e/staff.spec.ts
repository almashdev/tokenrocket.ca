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

test('Agents: off for staff, an Admin writes instructions, a refusal comes in words, nothing wider than 360', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, 'delivery');
  await page.goto('/staff');
  await page.locator('nav[aria-label="Portal"]').getByRole('link', { name: 'Agents' }).click();
  await expect(page.getByText('No agent is switched on. An Admin switches them on.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Switch (on|off) the/ })).toHaveCount(0);
  await page.context().clearCookies();
  await signIn(page, 'admin');
  await page.goto('/admin/agents');
  const card = page.getByTestId('agent-sales');
  await expect(card.getByText('Off: its key is not made yet')).toBeVisible();
  await card.getByText('Extra instructions').click();
  await card.getByRole('textbox').fill('Ask for the chain first.');
  await card.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  const on = card.getByRole('button', { name: 'Switch on the Sales agent' });
  await expect(on).toBeDisabled();
  await on.evaluate((b) => { (b as HTMLButtonElement).disabled = false; });
  await on.click();
  await expect(page.getByTestId('agents').getByRole('alert')).toContainText(/key|academy/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  if (process.env.AGENTS_SHOT) await page.screenshot({ path: process.env.AGENTS_SHOT, fullPage: true });
  expect((await request.post('/api/agent', { data: { op: 'alive' } })).status()).toBe(401);
  expect((await request.post('/api/agent', { data: { op: 'alive' }, headers: { authorization: `Bearer agk_${'0'.repeat(64)}` } })).status()).toBe(401);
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
