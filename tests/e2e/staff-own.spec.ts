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
