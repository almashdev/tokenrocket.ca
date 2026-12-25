import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('What\'s new never reopens by itself on a later visit and opens from its link', async ({ page }) => {
  await signIn(page, 'delivery');
  await page.goto('/staff/tasks');
  const dialog = page.getByTestId('whats-new');
  await page.waitForLoadState('networkidle');
  // earlier specs may already have seen it as this role; the first visit of a person opens it by itself (db/tests/25 and the unit test cover that)
  if (await dialog.isVisible()) { await page.getByTestId('whats-new-body').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await page.getByTestId('whats-new-dismiss').click(); await expect(dialog).toBeHidden(); await page.waitForLoadState('networkidle'); }
  await page.goto('/staff/tasks');
  await expect(dialog).toBeHidden();
  await page.waitForLoadState('networkidle');
  await page.getByTestId('whats-new-link').click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('fx-mute')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add to Apple Wallet' })).toHaveCount(0);
});
