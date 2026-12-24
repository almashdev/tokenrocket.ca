import { expect, test } from '@playwright/test';
import { checkPage, noOverflow, signIn, freshVisitor } from './helpers.ts';

test.beforeEach(freshVisitor);

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test('readiness check: 15 answers give a score and gaps, and the plan reaches Sales on the lead', async ({ page }) => {
  const tag = test.info().project.name;
  await page.goto('/tools/launch-readiness');
  const groups = page.locator('fieldset.tl-q');
  await expect(groups).toHaveCount(15);
  for (let i = 0; i < 15; i++) await groups.nth(i).getByRole('radio', { name: i === 9 ? 'No' : 'Yes', exact: true }).check();
  await page.getByRole('button', { name: 'Show my score' }).click();
  await expect(page).toHaveURL(/audit=no/);
  const result = page.getByTestId('tool-result');
  await expect(result).toContainText('Get an outside audit');
  await checkPage(page, new URL(page.url()).pathname + new URL(page.url()).search);
  await noOverflow(page);
  await result.getByRole('link', { name: 'Send this plan to TokenRocket' }).click();
  await expect(page.getByText('Your plan goes with this enquiry')).toContainText('Launch readiness check:');
  await page.getByLabel('Name', { exact: true }).fill('Tia Example');
  await page.getByLabel('Email', { exact: true }).fill(`tia-${tag}@example.test`);
  await page.getByLabel('Project Name').fill(`Lyra ${tag}`);
  await page.getByLabel('Project Stage').selectOption('pre-launch');
  await page.getByLabel('Budget Range').selectOption('25k-50k');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Start a Project' }).click();
  await expect(page.getByText('Your reference is')).toBeInViewport();
  await signIn(page, 'sales');
  await page.goto('/staff/leads?tab=pool');
  await page.getByRole('link', { name: `Lyra ${tag}` }).first().click();
  await expect(page.getByRole('heading', { name: 'Plan from our tools' })).toBeVisible();
  await expect(page.getByText('Security: Get an outside audit')).toBeVisible();
});

test('timeline planner: a far date gives dated steps and a calendar file, a close one warns', async ({ page, request }) => {
  await page.goto('/tools/launch-timeline');
  await page.getByLabel('Launch date').fill(day(200));
  await page.getByRole('button', { name: 'Show my timeline' }).click();
  await expect(page.getByTestId('tool-result')).toContainText('Every step fits');
  await expect(page.getByText('Outside audit of the contract')).toBeVisible();
  const ics = await request.get((await page.getByRole('link', { name: /calendar/ }).getAttribute('href'))!);
  expect(ics.headers()['content-type']).toContain('text/calendar');
  expect(await ics.text()).toContain('SUMMARY:Launch day');
  await page.getByLabel('Launch date').fill(day(20));
  await page.getByRole('button', { name: 'Update my timeline' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'too close' })).toContainText('first date that fits');
  await checkPage(page, new URL(page.url()).pathname + new URL(page.url()).search);
});

test('unlock planner: refuses percents that miss 100, then shows the chart, table and CSV', async ({ page, request }) => {
  await page.goto('/tools/unlock-schedule');
  await page.getByLabel('Total supply').fill('1,000,000');
  const g = (n: number) => page.locator('fieldset.tl-set').nth(n);
  await g(0).getByLabel('Name').fill('Community'); await g(0).getByLabel('Percent of supply').fill('60'); await g(0).getByLabel('Unlocks over').fill('12');
  await g(1).getByLabel('Name').fill('Team'); await g(1).getByLabel('Percent of supply').fill('30'); await g(1).getByLabel('Cliff').fill('6'); await g(1).getByLabel('Unlocks over').fill('12');
  await page.getByRole('button', { name: 'Show my schedule' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'add up to 90 percent' })).toBeVisible();
  await g(1).getByLabel('Percent of supply').fill('40');
  await page.getByRole('button', { name: 'Show my schedule' }).click();
  await expect(page.getByTestId('tool-result')).toContainText('Everything is unlocked by month 18');
  await expect(page.locator('.tl-table tbody tr')).toHaveCount(19);
  const csv = await request.get((await page.getByRole('link', { name: 'Download CSV' }).getAttribute('href'))!);
  expect((await csv.text()).trim().split('\r\n').at(-1)).toContain('18,');
  await checkPage(page, new URL(page.url()).pathname + new URL(page.url()).search);
  await noOverflow(page);
});

test('the tools work without JavaScript', async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage();
  await page.goto('/tools/launch-timeline');
  await page.getByLabel('Launch date').fill(day(120));
  await page.getByRole('button', { name: 'Show my timeline' }).click();
  await expect(page.getByTestId('tool-result')).toContainText('Launch day');
  await c.close();
});

test('on a phone the header keeps Start a Project in reach and the cookie notice leaves the first button free', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone-375', 'phone only');
  await page.goto('/');
  const bar = page.locator('.ckbar'); await expect(bar).toBeVisible();
  const main = (await page.locator('#hero a[href="#contact"]').boundingBox())!, notice = (await bar.boundingBox())!;
  expect(main.y + main.height).toBeLessThan(notice.y);
  await expect(page.locator('nav[aria-label="Main navigation"]').getByRole('link', { name: 'Start a Project' })).toBeVisible();
  await noOverflow(page);
});
