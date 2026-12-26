import { expect, test } from '@playwright/test';
import { closeNews, freshVisitor, noOverflow, signIn } from './helpers.ts';
import { sql } from './portal-pages.ts';

test.beforeEach(freshVisitor);

// The tools above a staff list (almash REQ-112): find, filter, Show more, and a sort that is there on the next visit.
test('a staff list is found in, filtered and sorted, and the sort is remembered', async ({ page }) => {
  sql("delete from app.list_sort where true; delete from app.todo where source = 'lists'; insert into app.todo (title, priority, role, source, created_at) select 'List row no' || lpad(n::text, 2, '0'), 2, (array['sales', 'finance'])[1 + n % 2], 'lists', now() - n * interval '1 hour' from generate_series(1, 70) n");
  await signIn(page, 'admin');
  await page.goto('/staff/tasks');
  await closeNews(page);
  const list = page.locator('[data-list="task-due-for-opened"]'), rows = list.locator('tbody > tr:visible'), t = (id: string) => list.getByTestId(id);
  await expect(rows).toHaveCount(50);
  await noOverflow(page);
  await t('list-more').click();
  expect(await rows.count()).toBeGreaterThanOrEqual(70);
  await t('list-find').fill('no07 list');
  await expect(rows).toHaveCount(1);
  await expect(t('list-count')).toContainText('1 of ');
  await t('list-clear').click();
  await t('list-filter').first().selectOption('Role: finance');
  await expect(t('list-count')).toContainText(' of ');
  await page.reload();
  await expect(t('list-count')).toContainText(' of ');   // the filter stays on this device
  await t('list-clear').click();
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/list-sort'));
  await t('list-sort').selectOption('az');
  expect((await saved).status()).toBe(204);
  const first = await rows.first().innerText();
  await page.reload();
  await expect(t('list-sort')).toHaveValue('az');
  expect(await rows.first().innerText()).toBe(first);
  sql("delete from app.list_sort where true; delete from app.todo where source = 'lists'");
});

test('only a signed-in person keeps a sort, and a page with a search keeps that one', async ({ page, request }) => {
  const send = { data: { list: 'leads', sort: 'az' }, headers: { 'sec-fetch-site': 'same-origin' } };
  expect((await request.post('/api/list-sort', send)).status()).toBe(401);
  await signIn(page, 'admin');
  for (const path of ['/staff/projects', '/staff/activity', '/admin/audit', '/admin/emails', '/admin/clients']) {
    await page.goto(path);
    await expect(page.locator('#page input[type=search], #page input[name=q]'), path).toHaveCount(1);
  }
});

test('Today counts the late projects of the list it opens', async ({ page }) => {
  for (const role of ['admin', 'delivery', 'sales'] as const) {
    await signIn(page, role);
    await page.goto('/staff/projects?status=late');
    const n = await page.locator('table tbody > tr').count();
    await page.goto('/staff');
    const line = page.locator('#page a[href="/staff/projects?status=late"]');
    if (n) await expect(line, role).toContainText(String(n)); else await expect(line, role).toHaveCount(0);
  }
});
