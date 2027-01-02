import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { checkPage, freshVisitor, noOverflow, signIn } from './helpers.ts';
import { sql } from './portal-pages.ts';

test.beforeEach(freshVisitor);

// 0164: an Admin writes one marketing email, looks at it, tests it, schedules it, stops it, and sees real counts after it went out.
test('an Admin writes, previews, tests, schedules, stops and sends a marketing email', async ({ page, request }, info) => {
  const tag = info.project.name.replace(/\W/g, ''), subject = `Two new guides ${tag}`, mail = (n: number) => `news${n}-${tag}@example.test`.toLowerCase();
  const address = sql("select value from app.setting where key = 'brand.mailing_address'"), hours = sql("select pg_get_functiondef('app._client_hours(timestamptz)'::regprocedure)");
  sql(`delete from app.contact_consent where email like 'news%'; delete from app.campaign where subject like '%${tag}'; update app.setting set value = '""' where key = 'brand.mailing_address'`);
  for (const n of [1, 2]) sql(`insert into app.contact_consent (email, brand_id, channel, status, basis) values ('${mail(n)}', 'tokenrocket', 'email', 'granted', 'express')`);
  sql(`insert into app.contact_consent (email, brand_id, channel, status, basis) values ('${mail(3)}', 'tokenrocket', 'email', 'granted', 'implied')`);
  const people = Number(sql('select count(*) from app.campaign_people()'));
  try {
    await signIn(page, 'admin');
    await checkPage(page, '/admin/greetings');
    await expect(page.getByText('No marketing email goes out until the mailing address is filled in.')).toBeVisible();
    await page.getByRole('link', { name: 'Write an email' }).click();
    await page.getByLabel('Subject').fill(subject);
    await page.getByLabel('Message').fill('We get you more with guaranteed growth.');
    await page.getByRole('button', { name: 'Save and preview' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'We never promise' })).toContainText('"guaranteed"');
    await expect(page.getByLabel('Subject')).toHaveValue(subject);   // what was typed stays
    await page.getByLabel('Message').fill('We wrote two guides.\n\nInside:\n* what to prepare\n* how to answer your community');
    await page.getByLabel('Words on the button').fill('Read the guides');
    await page.getByLabel('Page it opens').fill('https://tokenrocket.ca/playbooks');
    await page.getByRole('button', { name: 'Save and preview' }).click();
    await expect(page.getByText('Saved. Look at it below')).toBeVisible();
    const look = page.frameLocator('iframe');
    await expect(look.getByRole('heading', { name: subject })).toBeVisible();
    await expect(look.getByRole('link', { name: 'Read the guides' })).toHaveAttribute('href', /\/playbooks$/);
    await expect(look.getByText('from TokenRocket marketing email')).toBeVisible();
    await noOverflow(page);
    // the preview runs no script, so the accessibility check cannot look inside it: it is taken out of the copy on the screen first
    const draft = page.url();
    await page.evaluate(() => document.querySelector('iframe')?.remove());
    expect((await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    await page.goto(draft);
    await page.getByRole('button', { name: 'Send a test to me' }).click();
    await expect(page.getByText('on its way to your own address')).toBeVisible();
    expect(sql(`select category from app.email_job where code = 'campaign_test' and data ->> 'subject' = '${subject}'`)).toBe('staff');

    const tomorrow = sql("select (now() at time zone 'America/Toronto')::date + 1");
    await page.getByLabel('Day').fill(tomorrow);
    await page.getByRole('button', { name: 'Schedule' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Every marketing email has to show it' })).toBeVisible();
    sql(`update app.setting set value = '"1 Test Street, Toronto"' where key = 'brand.mailing_address'`);
    await expect(page.getByLabel('Day')).toHaveValue(tomorrow);
    await page.getByRole('button', { name: 'Schedule' }).click();
    await expect(page.getByText(`Scheduled. ${people} ${people === 1 ? 'person gets' : 'people get'} it.`)).toBeVisible();
    await page.goto(`/admin/greetings?view=calendar&month=${tomorrow.slice(0, 7)}`);
    await noOverflow(page);
    await page.getByRole('link', { name: subject }).click();
    await page.getByRole('button', { name: 'Stop it and change it' }).click();
    await expect(page.getByText('Nobody got it. It is a draft again.')).toBeVisible();
    await page.getByLabel('Day').fill(tomorrow);
    await page.getByRole('button', { name: 'Schedule' }).click();
    await expect(page.getByText(/^Scheduled\./)).toBeVisible();

    // its hour comes: the minute tick writes and sends it
    sql("create or replace function app._client_hours(p_at timestamptz) returns boolean language sql immutable set search_path = app, pg_temp as 'select true'");
    sql(`update app.campaign set send_at = now() - interval '1 minute' where subject = '${subject}'`);
    const tick = async (job: string) => expect((await request.post(`/api/tick?job=${job}`, { headers: { authorization: 'Bearer tick-secret-123' } })).ok()).toBeTruthy();
    await tick('campaigns');
    const got = sql(`select string_agg(to_address, ' ' order by to_address) from app.notification_outbox where code = 'campaign' and subject = '${subject}'`);
    expect(got).toContain(mail(1)); expect(got).toContain(mail(2)); expect(got).not.toContain(mail(3));
    expect(sql(`select count(*) from app.notification_outbox where subject = '${subject}' and unsubscribe_url like '%/api/unsubscribe?e=%' and html like '%1 Test Street%'`)).toBe(String(people));
    sql(`update app.notification_outbox set status = 'sent', sent_at = now() - interval '1 minute' where subject = '${subject}' and code = 'campaign'`);
    // one of them presses Unsubscribe in the email
    const link = sql(`select unsubscribe_url from app.notification_outbox where to_address = '${mail(1)}' and subject = '${subject}'`);
    expect((await request.post(new URL(link).pathname + new URL(link).search)).status()).toBeLessThan(400);
    await tick('campaigns');
    await page.reload();
    const fact = (name: string) => page.locator('dt', { hasText: new RegExp(`^${name}$`) }).locator('xpath=following-sibling::dd[1]');
    await expect(fact('State')).toHaveText('Sent'); await expect(fact('Sent')).toHaveText(String(people)); await expect(fact('Unsubscribed')).toHaveText('1');
    sql("update app.alert set snoozed_until = null where code = 'campaign_over'");   // a run at night: quiet hours hold it
    await page.goto('/staff/alerts');
    await expect(page.getByText('Your marketing email is sent').first()).toBeVisible();
  } finally {
    sql(hours); sql(`update app.setting set value = $v$${address}$v$ where key = 'brand.mailing_address'; delete from app.contact_consent where email like 'news%'`);
  }
});

test('Sales has no marketing email page', async ({ page }) => {
  await signIn(page, 'sales');
  await page.goto('/admin/greetings');
  await expect(page.getByRole('heading', { name: 'Marketing email' })).toHaveCount(0);
});
