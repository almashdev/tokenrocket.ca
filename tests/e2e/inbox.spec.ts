import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { checkPage, freshVisitor, noOverflow, signIn } from './helpers.ts';
import { seedPortal } from './portal-pages.ts';

test.beforeEach(freshVisitor);

// One inbox and the emails that were set aside (0154), on a phone and a computer: Sales reads why an email is there, says "This is a customer" once,
// takes the lead in the inbox and can answer; a message on a project waits there and is answered in the same conversation.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const mail = (id: string, from: string, subject: string, body: string, why: string) => sql(`select app.inbox_mail_in('${JSON.stringify({ message_id: `<${id}>`, from, to: 'hello@tokenrocket.ca', subject, body, words: body, received_at: new Date().toISOString(), why })}'::jsonb)`);
/** SHOTS=<folder> keeps a picture of each page on the way. */
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize()!.width}.png`, fullPage: true }); };

test('an email that was set aside becomes a lead in the inbox', async ({ page }) => {
  const n = String(page.viewportSize()!.width), from = `lost-${n}@example.test`;
  mail(`aside-${n}`, from, 'Partner news', 'We launch a game token in March and look for help with the community. Can we talk this week?', 'pitch');
  mail(`bank-${n}`, `bank-${n}@example.test`, `Statement ${n}`, 'Balance of the account', 'bank');
  await signIn(page, 'sales');
  await checkPage(page, '/staff/leads?tab=aside');
  const rows = page.getByTestId('mail-aside').locator('li'), row = rows.filter({ has: page.getByRole('button', { name: 'This is a customer' }) }).first(), bank = rows.filter({ hasText: 'From the bank' }).first();
  await expect(row).toContainText('Somebody who sells to us');
  await expect(row).not.toContainText(from);
  // Sales reads that mail of the bank is there, not what or who
  await expect(bank).toContainText('Kept for an Admin');
  await expect(page.getByTestId('mail-aside')).not.toContainText(/Statement|bank-/);
  await expect(bank.getByRole('button')).toHaveCount(0);
  await noOverflow(page);
  await shot(page, 'aside');
  await row.getByRole('button', { name: 'This is a customer' }).click();
  await expect(page.getByTestId('mail-aside').getByRole('status')).toContainText('It is a lead now');
  await page.getByTestId('mail-aside').getByRole('link', { name: 'Open' }).click();
  await expect(page).toHaveURL(/\/staff\/inbox\?c=lead/);
  await expect(page.getByText('We launch a game token').filter({ visible: true }).first()).toBeVisible();
  await shot(page, 'thread-pool');
  await page.getByRole('button', { name: 'Take it' }).click();
  await expect(page.getByLabel(`Email to ${from}`)).toBeVisible();
  expect(sql(`select count(*) from app.lead where email = '${from}' and owner_id is not null`)).toBe('1');
  await noOverflow(page);
  await shot(page, 'thread');
});
test('a message on a project waits in the inbox and is answered there', async ({ page }) => {
  await signIn(page, 'admin');
  seedPortal();
  const n = String(page.viewportSize()!.width), project = sql(`select id from app.project where number = 'TR-9701'`);
  sql(`insert into app.project_message (project_id, author, body) values ('${project}', 'client', 'Is the plan ${n} ready?'); select app.inbox_wait_fill()`);
  await page.goto('/staff/messages');
  await expect(page).toHaveURL(/\/staff\/inbox$/);   // the old address leads here
  await checkPage(page, '/staff/inbox');
  await expect(page.getByTestId('menu-count').first()).toHaveCount(1);
  await expect(page.getByText(`Is the plan ${n} ready?`).filter({ visible: true }).first()).toBeVisible();
  await shot(page, 'inbox');
  await page.goto(`/staff/inbox?c=text:${project}`);
  await expect(page.getByText('Project message').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Project message', exact: true }).click();
  await page.getByLabel(/^Project message to/).fill(`Plan ${n} is on its way.`);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect.poll(() => sql(`select count(*) from app.project_message where author = 'staff' and body = 'Plan ${n} is on its way.'`)).toBe('1');
  await noOverflow(page);
  await shot(page, 'project-thread');
  await page.goto(`/staff/projects/${project}`);
  await page.getByText('Show emails, chats, forms and messages').click();
  await expect(page.locator('.aki-history').getByText(`Plan ${n} is on its way.`).first()).toBeVisible();
  await noOverflow(page);
  await shot(page, 'project');
  await checkPage(page, `/admin/clients?history=${sql(`select client_id from app.project where id = '${project}'`)}`);
  await expect(page.locator('.aki-history').getByText(`Plan ${n} is on its way.`).first()).toBeVisible();
  await shot(page, 'client');
});
