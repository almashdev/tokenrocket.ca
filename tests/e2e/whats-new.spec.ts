import { expect, test } from '@playwright/test';
import { closeNews, labelsInButtons, noOverflow, panelFits, signIn } from './helpers.ts';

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

// REQ-017, the owner's words: "The text is just going off on the sides." The smallest phones are 360 wide.
test('What\'s new and Report a bug fit a phone of 360, with the largest text too', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const role of ['sales', 'admin'] as const) await test.step(role, async () => {
    await signIn(page, role);
    await page.goto(role === 'admin' ? '/admin' : '/staff');
    await closeNews(page);
    for (const size of ['100%', '200%']) await test.step(size, async () => {
      await page.addStyleTag({ content: `html { font-size: ${size} !important; }` });
      await noOverflow(page);
      await labelsInButtons(page, 'footer');
      for (const [link, panel] of [['whats-new-link', 'whats-new'], ['bug-report-open', 'bug-report-dialog']] as const) {
        await page.getByTestId(link).click();
        await panelFits(page, page.getByTestId(panel));
        await noOverflow(page);
        await page.keyboard.press('Escape');
        await expect(page.getByTestId(panel)).toBeHidden();
      }
    });
  });
});
