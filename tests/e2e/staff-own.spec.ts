import { expect, test } from '@playwright/test';
import { checkPage, freshVisitor, noOverflow, signIn } from './helpers.ts';
import { seedPortal, sql } from './portal-pages.ts';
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
    await page.goto('/staff/money'); await expect(page.getByRole('heading', { name: 'Money', exact: true })).toHaveCount(0);
    await page.goto('/staff'); await menu();
    await page.getByRole('button', { name: 'Switch to Finance' }).click();
    await expect(page.getByText('You work in Finance now.')).toBeVisible();
    await checkPage(page, '/staff/money');
    await expect(page.locator('nav a[href="/staff/leads"]')).toHaveCount(0);   // the menu is the one of Finance
    await page.goto('/admin/team'); await expect(page).toHaveURL(/\/staff$/);
    await menu();
    await page.getByRole('button', { name: 'Switch to Sales' }).click();
    await expect(page.getByText('You work in Sales now.')).toBeVisible();
    await page.goto('/staff/money'); await expect(page.getByRole('heading', { name: 'Money', exact: true })).toHaveCount(0);
    // the Admin takes it away: nothing to switch to
    sql(`update app.staff set extra_role = null where id = '${sam}'`);
    await page.goto('/staff'); await menu();
    await expect(page.getByRole('button', { name: /^Switch to/ })).toHaveCount(0);
  } finally { sql(`update app.staff set extra_role = null where id = '${sam}'`); }
});

// 0164: the day of a milestone in the calendar of the person who leads the project.
test('Delivery switches calendar invitations on and gets a new milestone, its move and its end', async ({ page, request }) => {
  const dan = STAFF_ID.delivery!, title = 'Calendar check';
  await signIn(page, 'admin'); seedPortal();   // the example project
  await signIn(page, 'delivery');
  const project = sql("select id from app.project where enquiry_id = '00000000-0000-4000-8000-00000000c002'"), lead = sql(`select coalesce(delivery_id::text, '') from app.project where id = '${project}'`), status = sql(`select status from app.project where id = '${project}'`);
  const tick = async () => expect((await request.post('/api/tick?job=staff_invites', { headers: { authorization: 'Bearer tick-secret-123' } })).ok()).toBeTruthy();
  const last = (k: string) => sql(`select data ->> '${k}' from app.email_job where code = 'staff_calendar_invite' order by created_at desc, (data ->> 'sequence')::int desc limit 1`);
  const clear = () => sql(`delete from app.milestone where title = '${title}'; update app.alert_prefs set calendar_invites = false where staff_id = '${dan}'; delete from app.staff_invite where staff_id = '${dan}'; delete from app.notification_outbox where code = 'staff_calendar_invite'; delete from app.email_job where code = 'staff_calendar_invite'`);
  clear(); sql(`update app.project set delivery_id = '${dan}' where id = '${project}'`);
  try {
    await page.goto('/staff/alerts');
    await page.getByLabel('Calendar invitations').check();
    await page.locator('section', { hasText: 'Emails I asked for' }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await tick(); expect(sql("select count(*) from app.email_job where code = 'staff_calendar_invite'")).toBe('0');   // nothing for what was planned before
    sql(`insert into app.milestone (project_id, title, due_on, sort) values ('${project}', '${title}', current_date + 20, 99)`);
    await tick(); expect([last('method'), last('sequence'), last('title')]).toEqual(['REQUEST', '0', title]);
    const uid = last('uid');
    sql(`update app.milestone set due_on = current_date + 22 where title = '${title}'`);
    await tick(); expect([last('method'), last('sequence'), last('uid')]).toEqual(['REQUEST', '1', uid]);
    sql(`delete from app.milestone where title = '${title}'`);
    await tick(); expect([last('method'), last('sequence'), last('uid')]).toEqual(['CANCEL', '2', uid]);
    // each leaves as its own email, with the subject that names the project only
    for (const job of ['email_render', 'email_render', 'email_send', 'email_send', 'email_send']) await request.post(`/api/tick?job=${job}`, { headers: { authorization: 'Bearer tick-secret-123' } });
    expect(sql(`select count(*) from app.notification_outbox where code = 'staff_calendar_invite' and status = 'sent' and created_at > now() - interval '2 minutes'`)).toBe('3');
  } finally { clear(); sql(`update app.project set delivery_id = nullif('${lead}', '')::uuid where id = '${project}'`); expect(status).not.toBe(''); }
});
