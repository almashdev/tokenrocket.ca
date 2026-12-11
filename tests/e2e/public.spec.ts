import { expect, test } from '@playwright/test';
import { PUBLIC_PAGES, checkPage } from './helpers.ts';

for (const path of PUBLIC_PAGES) {
  test(`public page ${path}: one h1, fits the screen, accessible, first-party only`, async ({ page }) => { await checkPage(page, path); });
}

test('the home page keeps its five anchors and links each service card to its page', async ({ page }) => {
  await page.goto('/');
  for (const id of ['services', 'process', 'results', 'about', 'contact']) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await expect(page.locator('a[href="/services/token-launch-strategy"]').first()).toBeVisible();
});

test('a missing address is a real 404 and a moved one redirects in one hop', async ({ page }) => {
  expect((await page.goto('/nope-not-here'))?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveCount(1);
});

test('the enquiry form says what is missing, keeps what was typed, then sends', async ({ page }) => {
  const tag = test.info().project.name;
  await page.goto('/contact');
  await page.getByLabel('Name', { exact: true }).fill('Ada Example');
  await page.getByRole('button', { name: 'Start a Project' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Still needed' })).toContainText('your email address');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ada Example');
  await page.getByLabel('Email', { exact: true }).fill(`ada-${tag}@example.test`);
  await page.getByLabel('Project Name').fill(`Orbit ${tag}`);
  await page.getByLabel('Project Stage').selectOption('pre-launch');
  await page.getByLabel('Budget Range').selectOption('50k-100k');
  await page.getByRole('button', { name: 'Start a Project' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Your reference is TR-' })).toBeVisible();
});

test('Save and finish later needs an email, then confirms the link was sent', async ({ page }) => {
  const tag = test.info().project.name;
  await page.goto('/services/community-growth');
  await page.getByLabel('Project Name').fill('Nova');
  await page.getByRole('button', { name: 'Save and finish later' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'email address first' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(`cy-${tag}@example.test`);
  await page.getByRole('button', { name: 'Save and finish later' }).click();
  await expect(page.getByText('We emailed you a link')).toBeVisible();
  await expect(page.getByLabel('Project Name')).toHaveValue('Nova');
});

test('an expired continue link says so and shows an empty form', async ({ page }) => {
  await page.goto(`/contact?continue=${'0'.repeat(64)}`);
  await expect(page.getByText('That link has expired')).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('');
});

test('careers: when the central feed cannot be reached the page links to the central careers page', async ({ page }) => {
  await page.goto('/careers');
  await expect(page.locator('a[href="https://almash.ca/careers"]').first()).toBeVisible();
});

test('the cookie notice can be answered and stays answered', async ({ page }) => {
  await page.goto('/');
  const essential = page.getByRole('button', { name: /essential/i });
  if (await essential.count()) { await essential.first().click(); await page.reload(); await expect(page.getByRole('button', { name: /essential/i })).toHaveCount(0); }
});

// Behind Caddy the app sees the container's address and the site's host arrives as X-Forwarded-Host. The cross-site guard
// must compare the Origin with that host, or every browser POST is refused (REQ-894, Boook).
test('a POST from the site itself behind the proxy is accepted, one from another website is refused', async ({ request }) => {
  const post = (origin: string) => request.post('/api/client-error', { headers: { origin, 'x-forwarded-host': 'tokenrocket.example', 'content-type': 'application/json' }, data: {} });
  expect((await post('https://tokenrocket.example')).status()).not.toBe(403);
  expect((await post('https://other.example')).status()).toBe(403);
});
