import { expect, test } from '@playwright/test';
import { labelsInButtons, noOverflow, panelFits, signIn } from './helpers.ts';

// Release 46 port (phone layout): at 375 and 320 px the public menu opens inside the screen, the portal's top row and
// menu wrap instead of running off the side, and no page scrolls sideways, for every staff role. Phone project only.
const isPhone = () => test.info().project.name.includes('phone');

test('the public menu fits a phone at 375 and 320', async ({ page }) => {
  test.skip(!isPhone(), 'phone widths only');
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await noOverflow(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await panelFits(page, page.getByTestId('mobile-menu'));
    await page.getByRole('button', { name: 'Close menu' }).click();
    await expect(page.getByTestId('mobile-menu')).toBeHidden();
  }
});

for (const role of ['admin', 'sales', 'delivery', 'finance'] as const) {
  test(`the portal top row and menu fit a phone at 375 and 320 (${role})`, async ({ page }) => {
    test.skip(!isPhone(), 'phone widths only');
    await signIn(page, role);
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 740 });
      for (const path of ['/staff', '/staff/alerts', ...(role === 'admin' ? ['/admin/settings', '/admin/seo/pages'] : [])]) {
        await page.goto(path, { waitUntil: 'networkidle' });
        await noOverflow(page);
        await labelsInButtons(page, '[data-testid="portal-top"]');
        await labelsInButtons(page, 'nav[aria-label="Portal"]');
      }
    }
  });
}
