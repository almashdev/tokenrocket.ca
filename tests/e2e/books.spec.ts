import { expect, test } from '@playwright/test';
import { closeNews, noOverflow, signIn } from './helpers.ts';

// REQ-018: the books are on this site. Finance writes an entry, finds it in the general ledger and takes the books along.
test('the books: an entry that does not balance is refused, one that does is in the ledger and in the download', async ({ page }, info) => {
  const memo = `Wallet fee of the test, ${info.project.name}`;
  await signIn(page, 'finance');
  await page.goto('/staff/accounting?view=journal');
  await closeNews(page);
  const write = async (credit: string) => {
    await page.getByLabel('What it is for').fill(memo);
    await page.getByLabel('Account 1').selectOption('5000'); await page.getByLabel('Debit 1').fill('12.50');
    await page.getByLabel('Account 2').selectOption('1010'); await page.getByLabel('Credit 2').fill(credit);
    await page.getByRole('button', { name: 'Post the entry' }).click();
  };
  await write('12.00');
  await expect(page.getByRole('alert').filter({ hasText: /\w/ }).first()).toBeVisible();
  await expect(page.getByText(memo)).toHaveCount(0);
  await page.goto('/staff/accounting?view=journal');
  await write('12.50');
  await expect(page.getByText(memo).first()).toBeVisible();
  await page.goto('/staff/accounting?view=gl&account=5000');
  await expect(page.getByText(memo).first()).toBeVisible();
  await noOverflow(page);
  for (const [name, type, head] of [['Download CSV', 'text/csv', memo], ['Download PDF', 'application/pdf', '%PDF']] as const) {
    const file = await page.request.get((await page.getByRole('link', { name }).getAttribute('href'))!);
    expect(file.headers()['content-type']).toContain(type);
    expect((await file.body()).toString('latin1')).toContain(head);
  }
  await signIn(page, 'sales');
  await page.goto('/staff/accounting');
  await expect(page).toHaveURL(/\/staff$/);
});
