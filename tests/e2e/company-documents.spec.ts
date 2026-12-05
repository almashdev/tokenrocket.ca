import { expect, test } from '@playwright/test';
import { signIn } from './helpers.ts';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

test('Admin uploads a PDF, adds a version, downloads it, and a non-PDF is refused', async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, 'admin');
  await page.goto('/admin/company-documents');
  await page.locator('input[name=title]').fill('Terms of work e2e');
  await page.getByLabel(/PDF file/).setInputFiles({ name: 'terms.pdf', mimeType: 'application/pdf', buffer: PDF });
  await page.getByRole('button', { name: 'Upload', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.getByRole('link', { name: 'Terms of work e2e' }).first().click();
  await page.waitForLoadState('networkidle');
  await page.getByLabel(/PDF file/).setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf at all') });
  await page.getByRole('button', { name: 'Upload new version' }).click();
  await page.waitForURL(/error=/);
  await expect(page.locator('p[role=alert]')).toContainText('Only PDF files');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('What changed (optional)').fill('Second draft');
  await page.getByLabel(/PDF file/).setInputFiles({ name: 'terms2.pdf', mimeType: 'application/pdf', buffer: PDF });
  await page.getByRole('button', { name: 'Upload new version' }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await expect(page.getByText('v2').first()).toBeVisible();
  const id = /company-documents\/([0-9a-f-]{36})/.exec(page.url())![1];
  const res = await page.request.get(`/admin/company-documents/file?id=${id}&v=2`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('application/pdf');
  expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});
