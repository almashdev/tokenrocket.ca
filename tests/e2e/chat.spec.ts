import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

test('live chat: a visitor asks for a person, staff see it, take it and answer', async ({ page, browser }) => {
  await page.goto('/faq');
  await page.getByTestId('cookie-ok').click();
  await page.getByRole('button', { name: 'Chat', exact: true }).click();
  const box = page.getByLabel('Your message');
  await expect(box).toBeVisible();
  await box.fill('I want to talk to a real person please');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('log', { name: 'Messages' })).toContainText('real person', { timeout: 10_000 });

  const ctx = await browser.newContext();
  const staff = await ctx.newPage();
  await signIn(staff, 'sales');
  // signIn closes What's new itself; the handler is for one that opens later, and comes after it so the two never both click the same button
  await staff.addLocatorHandler(staff.getByTestId('whats-new'), async () => { await staff.getByTestId('whats-new-body').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await staff.getByTestId('whats-new-dismiss').click(); });
  await staff.goto('/staff/chat');
  await staff.getByRole('button', { name: /Waiting for a person/ }).first().click();
  await staff.getByRole('button', { name: 'Take this chat' }).dispatchEvent('click'); // the thread re-renders as it polls, so the button never counts as stable
  await staff.getByLabel('Reply', { exact: true }).fill('Hello, this is the team. How can we help?');
  await staff.getByRole('button', { name: 'Send', exact: true }).dispatchEvent('click');
  await expect(page.getByRole('log', { name: 'Messages' })).toContainText('this is the team', { timeout: 15_000 });
  await ctx.close();
});
