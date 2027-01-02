import { expect, test } from '@playwright/test';
import { checkPage, freshVisitor, noOverflow, signIn } from './helpers.ts';
import { sql } from './portal-pages.ts';
import { STAFF_ID } from './stack.ts';

test.beforeEach(freshVisitor);

// 0164: a person chooses the emails they want; every one is off until they do.
test('a person switches on an evening digest for themselves, and it comes with what is still open', async ({ page }) => {
  const sam = STAFF_ID.sales!;
  sql(`update app.alert_prefs set evening_digest = false, weekly_digest = false where staff_id = '${sam}'; delete from app.job_mark where name = 'staff_evening'; delete from app.email_job where code = 'staff_evening'; delete from app.todo where source = 'own'`);
  await signIn(page, 'sales');
  await checkPage(page, '/staff/alerts');
  await expect(page.getByLabel('Evening digest')).not.toBeChecked();
  await page.getByLabel('Evening digest').check();
  await page.locator('section', { hasText: 'Emails I asked for' }).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByLabel('Evening digest')).toBeChecked();
  await expect(page.getByLabel('Weekly digest')).not.toBeChecked();
  await noOverflow(page);
  sql(`insert into app.todo (title, due, assignee_id, source) values ('Send the plan', (now() at time zone 'America/Toronto')::date, '${sam}', 'own')`);
  sql(`select app.staff_digests_more(((now() at time zone 'America/Toronto')::date + time '17:05') at time zone 'America/Toronto')`);
  expect(sql(`select data -> 'lines' ->> 0 from app.email_job where code = 'staff_evening' and dedupe_key like '%${sam}'`)).toContain('To-dos due today or late');
  sql(`delete from app.todo where source = 'own'; update app.alert_prefs set evening_digest = false where staff_id = '${sam}'`);
});

// 0164: two roles, one at a time. An Admin gives the second one; the person switches and sees only the pages of the role they are in.
test('an Admin gives a second role, the person switches and switches back', async ({ page }, info) => {
  const phone = info.project.name.startsWith('phone'), sam = STAFF_ID.sales!, name = sql(`select name from app.staff where id = '${sam}'`);
  const menu = async () => { if (phone) await page.getByRole('button', { name: 'Menu' }).click(); };
  sql(`update app.staff set extra_role = null where id = '${sam}'`);
  try {
    await signIn(page, 'admin');
    await checkPage(page, '/admin/team'); await noOverflow(page);
    await expect(page.getByLabel(/^Second role of Admin/)).toHaveCount(0);   // never their own, never an Admin's
    const row = page.locator('tr', { hasText: name });
    await row.getByLabel(`Second role of ${name}`).selectOption('finance');
    await row.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('They switch between Sales and Finance')).toBeVisible();

    await signIn(page, 'sales');
    expect((await page.goto('/staff/money'))!.status()).toBe(404);
    await page.goto('/staff'); await menu();
    await page.getByRole('button', { name: 'Switch to Finance' }).click();
    await expect(page.getByText('You work in Finance now.')).toBeVisible();
    await checkPage(page, '/staff/money');
    expect((await page.goto('/staff/leads'))!.status()).toBe(404);
    await page.goto('/admin/team'); await expect(page).toHaveURL(/\/staff$/);
    await menu();
    await page.getByRole('button', { name: 'Switch to Sales' }).click();
    await expect(page.getByText('You work in Sales now.')).toBeVisible();
    expect((await page.goto('/staff/leads'))!.status()).toBe(200);
    // the Admin takes it away: nothing to switch to
    sql(`update app.staff set extra_role = null where id = '${sam}'`);
    await page.goto('/staff'); await menu();
    await expect(page.getByRole('button', { name: /^Switch to/ })).toHaveCount(0);
  } finally { sql(`update app.staff set extra_role = null where id = '${sam}'`); }
});
