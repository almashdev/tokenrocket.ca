import { expect, test } from '@playwright/test';

test('site search: a query finds a service and Enter goes there', async ({ page }) => {
  await page.goto('/faq');
  await page.getByTestId('site-search').click();
  const box = page.getByTestId('site-search-dialog').getByRole('combobox');
  await box.fill('token launch');
  await expect(page.getByTestId('site-search-dialog').getByRole('option', { name: /Token launch strategy/i }).first()).toBeVisible();
  await box.press('Enter');
  await expect(page).toHaveURL(/\/services\/token-launch-strategy$/);
});

test('site search: Control+K opens it and Escape closes it', async ({ page }) => {
  await page.goto('/faq');
  // the key works once the page has hydrated: press until the dialog is up
  await expect(async () => { await page.keyboard.press('Control+K'); await expect(page.getByTestId('site-search-dialog')).toBeVisible({ timeout: 1000 }); }).toPass({ timeout: 10_000 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('site-search-dialog')).toBeHidden();
});
