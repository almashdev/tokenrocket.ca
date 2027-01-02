import { expect, test } from '@playwright/test';
import { freshVisitor, noOverflow, signIn } from './helpers.ts';
import { sql } from './portal-pages.ts';

test.beforeEach(freshVisitor);
test.afterEach(() => { sql(`update app.setting set value = 'false' where key = 'game.on'`); sql(`update app.setting set value = '""' where key = 'game.prize'`); });

// REQ-027: the cookie jar stays off until an Admin writes a prize; then a visitor who said OK plays once and gets a code.
test('the prize game: no prize, no game; with a prize a visitor plays and the code is a lead for Sales', async ({ page, browser }, info) => {
  const email = `jar-${info.project.name}@example.test`, prize = 'A free review of your launch plan';
  await signIn(page, 'admin');
  await page.goto('/admin/settings?section=game');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Show the game on the site').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText(/Write the prize first/).filter({ visible: true }).first()).toBeVisible();
  expect(sql(`select value from app.setting where key = 'game.on'`)).toBe('false');
  await page.goto('/admin/settings?section=game');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Prize', { exact: true }).fill(prize);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Saved\.$/ })).toBeVisible();
  await page.getByLabel('Show the game on the site').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(() => sql(`select value from app.setting where key = 'game.on'`)).toBe('true');

  const visitor = await (await browser.newContext({ baseURL: info.project.use.baseURL, viewport: page.viewportSize()!, reducedMotion: 'reduce' })).newPage();
  await visitor.goto('/services');
  await visitor.getByRole('button', { name: 'OK', exact: true }).click();
  const game = visitor.getByRole('dialog', { name: 'Guess the cookies' });
  await expect(game).toBeVisible({ timeout: 30_000 });
  await noOverflow(visitor);
  await game.getByTestId('game-action').click();
  await expect(game.getByRole('heading', { name: `You won: ${prize}` })).toBeVisible();
  await game.getByRole('textbox', { name: 'Name' }).fill('Jo Example');
  await game.getByRole('textbox', { name: 'Email' }).fill(email);
  await game.getByRole('button', { name: 'Get my code' }).click();
  await expect(game.getByTestId('jar-code')).toHaveText(/^TR-[0-9A-F]{8}$/);
  expect(sql(`select count(*) from app.lead where source = 'game' and email = '${email}'`)).toBe('1');
  await game.getByRole('button', { name: 'Done' }).click();
  await expect(game).toBeHidden();
  await visitor.context().close();
});
