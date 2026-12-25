import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { checkPage, freshVisitor, signIn } from './helpers.ts';

test.beforeEach(freshVisitor);

// 0103: a proposal nobody signed near the day the work must start is said on the client's page, the staff page and in the To dos.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();

test('an unsigned proposal near its start: the client page, the email, the staff page and the To do', async ({ page }) => {
  const w = page.viewportSize()!.width, shots = process.env.SHOTS_DIR, key = `ps${w}`, token = `start${key}tokentokentoken0001`;
  await signIn(page, 'sales');
  const enq = sql(`with l as (insert into app.lead (form, name, email, project_name) values ('contact', 'Pia Client', '${key}@example.test', 'Pulsar') returning id),
    e as (insert into app.enquiry (number, lead_id, project_name, token_hash, launch_date) select 'TR-88${w}', id, 'Pulsar', md5('${key}') || md5('${key}x'), (now() at time zone 'America/Toronto')::date + 44 from l returning id),
    c as (insert into app.client (email, name) values ('${key}@example.test', 'Pia Client') returning id),
    p as (insert into app.proposal (enquiry_id, client_id, created_by, status, weeks, deposit_pct, summary, subtotal_cents, total_cents, token_sha256, link_token, sent_at, expires_at)
      select e.id, c.id, (select id from app.staff where role = 'sales' and active order by created_at desc limit 1), 'sent', 6, 50, 'Launch the Pulsar community.', 800000, 800000, '${createHash('sha256').update(token).digest('hex')}', '${token}', now() - interval '3 days', now() + interval '4 days' from e, c returning id, enquiry_id),
    x as (insert into app.proposal_line (proposal_id, name, unit_cents, amount_cents) select id, 'Launch strategy', 800000, 800000 from p) select enquiry_id from p`);
  sql(`select app.proposals_watch(((now() at time zone 'America/Toronto')::date + time '11:00') at time zone 'America/Toronto')`);
  expect(sql(`select count(*) from app.email_job where code = 'proposal_start_near' and to_address = '${key}@example.test'`)).toBe('1');

  await page.goto('/staff/tasks');
  await expect(page.getByText(`Get the proposal signed: TR-88${w}`)).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/tasks-${w}.png` });
  await checkPage(page, `/staff/proposals/${enq}`);
  await expect(page.getByTestId('start-by')).toContainText('Not signed. The work must start by');
  if (shots) await page.screenshot({ path: `${shots}/staff-${w}.png` });

  await page.context().clearCookies();
  await checkPage(page, `/proposal/${token}`);
  await expect(page.getByTestId('sign-by')).toContainText('to keep the full 6 weeks before your launch on');
  if (shots) await page.screenshot({ path: `${shots}/client-${w}.png` });
});
