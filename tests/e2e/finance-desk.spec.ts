import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { checkPage, closeNews, freshVisitor, noOverflow, signIn } from './helpers.ts';

test.beforeEach(freshVisitor);

// The finance desk (0161), as Finance at both widths: a payment on the wrong invoice, an invoice to anyone, expenses with receipts, and
// money made by project with its CSV.
const sql = (q: string): string => execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qtAc', q], { encoding: 'utf8' }).trim();
const door = (role: string, call: string, name: string, p: object) => sql(`select app.door((select id from app.staff where role = '${role}' and active order by created_at limit 1), 'aal2', '${call}', '${name}', '${JSON.stringify(p)}')`);
const key = () => `${Date.now().toString(36).slice(-5)}${test.info().project.name.replace(/\D/g, '').slice(0, 4)}`;
const card = (page: Page, title: string | RegExp) => page.locator('section', { has: page.getByRole('heading', { name: title }) }).last();
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize()!.width}.png`, fullPage: true }); };
const said = async (page: Page, text: RegExp | string) => { await expect(page.getByText(text).first()).toBeVisible(); await closeNews(page); };
/** An invoice to a made-up person, its id and number. */
const invoice = (k: string, n: number, amount = '100', currency = 'usd') => {
  door('finance', 'staff_do', 'invoice_direct', { name: `Ina ${k}`, email: `ina-${k}@example.test`, label: `Talk ${n} ${k}`, currency, line_1: 'Talk', amount_1: amount, tell: 'false' });
  const [id, number] = sql(`select id || ' ' || number from app.invoice where label = 'Talk ${n} ${k}'`).split(' ');
  return { id: id!, number: number! };
};
/** The invoice list names number, person and what is due: pick the one with this number. */
const choose = async (form: Locator, number: string) => { const s = form.getByLabel('To invoice'); await s.selectOption({ index: await s.locator('option').evaluateAll((o, n) => o.findIndex((x) => x.textContent!.includes(n)), number) }); };
const pay = (id: string, amount: string, k: string) => { door('finance', 'staff_do', 'invoice_record_payment', { invoice_id: id, amount, asset_code: 'usdc-base', tx_hash: `0x${k.padEnd(64, 'a').replace(/[^0-9a-f]/g, 'b')}` }); return sql(`select y.id from app.payment y join app.invoice i on i.number = y.reference where i.id = '${id}' and y.kind = 'manual'`); };
const paid = (id: string) => sql(`select paid_cents from app.invoice where id = '${id}'`);

test('a payment on the wrong invoice: moved, split and voided, and no client is emailed', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, 'finance');   // the first sign-in makes the person the door is asked as
  const k = key(), one = invoice(k, 1), two = invoice(k, 2), y = pay(one.id, '100', `1${k}`), mails = sql("select count(*) from app.email_job where to_address like '%@example.test'");
  await page.goto(`/staff/payments?on=${y}`);
  const c = card(page, /^Payment of/);
  await expect(c.getByText('Split it')).toBeVisible();
  await shot(page, 'payment-correct');
  const move = c.locator('form', { hasText: 'Move it' });
  await choose(move, two.number);
  await move.getByLabel('Why').fill('Typed on the wrong invoice');
  await move.getByRole('button', { name: 'Move it' }).click();
  await expect.poll(() => `${paid(one.id)} ${paid(two.id)}`).toBe('0 10000');
  await said(page, 'Typed on the wrong invoice');
  const moved = sql(`select y.id from app.payment y join app.invoice i on i.number = y.reference where i.id = '${two.id}' and y.kind = 'manual'`);
  await page.goto(`/staff/payments?on=${moved}`);
  const split = card(page, /^Payment of/).locator('form', { hasText: 'Split it' });
  await choose(split, one.number);
  await split.getByLabel('Amount to move').fill('40');
  await split.getByLabel('Why').fill('It paid two talks');
  await split.getByRole('button', { name: 'Split it' }).click();
  await expect.poll(() => `${paid(one.id)} ${paid(two.id)}`).toBe('4000 6000');
  const part = sql(`select y.id from app.payment y join app.invoice i on i.number = y.reference where i.id = '${one.id}' and y.kind = 'manual'`);
  await page.goto(`/staff/payments?on=${part}`);
  const gone = card(page, /^Payment of/).locator('form', { hasText: 'Void it' });
  await gone.getByLabel('Why').fill('The money never came');
  await gone.getByRole('button', { name: 'Void it' }).click();
  await expect.poll(() => paid(one.id)).toBe('0');
  await said(page, 'The money never came');
  await shot(page, 'payment-voided');
  await checkPage(page, `/staff/payments?on=${part}`);
  await noOverflow(page);
  expect(sql("select count(*) from app.email_job where to_address like '%@example.test'"), 'no email went to a client').toBe(mails);
});

test('an invoice to anyone: written, opened on its pay link, credited and voided', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const k = key();
  await signIn(page, 'finance');
  await page.goto('/staff/invoices');
  await checkPage(page, '/staff/invoices');
  const c = card(page, 'Write an invoice');
  await c.getByLabel('Name of the person or company').fill('Ina Partner');
  await c.getByLabel('Email', { exact: true }).fill(`partner-${k}@example.test`);
  await c.getByLabel('What it is for').fill(`Workshop ${k}`);
  await c.getByLabel('Currency').selectOption('cad');
  await c.getByLabel(/Client in Canada/).check();
  await c.getByLabel('Line 1', { exact: true }).fill('Workshop day');
  await c.getByLabel('Amount').first().fill('200');
  await c.getByRole('button', { name: 'Issue the invoice' }).click();
  await expect(page.getByRole('link', { name: /^INV-\d+/ }).first()).toBeVisible();
  const [id, number, token, total] = sql(`select id || ' ' || number || ' ' || pay_token || ' ' || total_cents from app.invoice where label = 'Workshop ${k}'`).split(' ');
  expect(total).toBe('22600');
  const client = await (await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: page.viewportSize() })).newPage();
  await client.goto(`/pay/${token}`);
  await expect(client.getByText('Workshop day').first()).toBeVisible();
  await expect(client.getByText('226.00').first()).toBeVisible();
  await noOverflow(client);
  await shot(client, 'direct-pay');
  await page.goto(`/staff/invoices?on=${id}`);
  await shot(page, 'invoice-one');
  await noOverflow(page);
  const one = card(page, new RegExp(`^${number}`));
  await one.getByLabel('Take off, before tax').fill('50');
  await one.getByLabel(/^Why, the/).fill('Half a day less');
  await one.locator('form', { hasText: 'Take off, before tax' }).getByRole('button').click();
  await expect.poll(() => sql(`select total_cents from app.invoice where id = '${id}'`)).toBe('16950');
  await page.goto(`/staff/invoices?on=${id}`);
  await card(page, new RegExp(`^${number}`)).getByLabel('Why it is voided').fill('They changed their mind');
  await card(page, new RegExp(`^${number}`)).getByRole('button', { name: 'Void it' }).click();
  await expect.poll(() => sql(`select status from app.invoice where id = '${id}'`)).toBe('void');
  await client.close();
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
test('expenses: Delivery adds one with its receipt, Sales does not see it, Finance says yes and pays back', async ({ page }) => {
  test.setTimeout(180_000);
  const k = key(), who = `Node host ${k}`, id = () => sql(`select id from app.expense where supplier = '${who}'`);
  await signIn(page, 'delivery');
  await page.goto('/staff/expenses');
  await checkPage(page, '/staff/expenses');
  await shot(page, 'expenses-own');
  const fill = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    const c = card(page, 'Add an expense');
    await c.getByLabel('Who was paid').fill(who); await c.getByLabel('What for').fill('Test servers'); await c.getByLabel('Amount').fill('113'); await c.getByLabel('HST in it').fill('13');
    await c.getByLabel(/^Receipt/).setInputFiles(file); await c.getByRole('button', { name: 'Add the expense' }).click();
  };
  await fill({ name: 'bill.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf at all') });
  await expect(page.getByRole('alert').filter({ hasText: 'must be a PDF' })).toBeVisible();
  expect(id()).toBe('');
  await fill({ name: 'bill.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText(who).first()).toBeVisible();
  const receipt = `/staff/expenses/receipt?id=${id()}`, own = await page.request.get(receipt);
  expect(own.status()).toBe(200); expect(own.headers()['content-type']).toBe('image/png');

  await page.context().clearCookies();
  await signIn(page, 'sales');
  await page.goto(`/staff/expenses?on=${id()}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Expenses' })).toBeVisible();
  await expect(page.getByText(who)).toHaveCount(0);
  expect((await page.request.get(receipt)).status()).toBe(404);

  await page.context().clearCookies();
  await signIn(page, 'finance');
  await page.goto('/staff/tasks');
  await expect(page.getByText('Check the expenses the team paid').first()).toBeVisible();
  await page.goto(`/staff/expenses?on=${id()}`);
  await closeNews(page);
  await shot(page, 'expense-check');
  await page.getByTestId('expense-acts').getByRole('button', { name: 'Approve' }).click();
  await expect.poll(() => sql(`select status from app.expense where id = '${id()}'`)).toBe('ok');
  await page.goto(`/staff/expenses?on=${id()}`);
  await page.getByTestId('expense-acts').getByLabel('Note').fill('Bank transfer');
  await page.getByRole('button', { name: 'Mark paid back' }).click();
  await expect.poll(() => sql(`select paid_back_on is not null from app.expense where id = '${id()}'`)).toBe('t');
  const rep = card(page, 'Costs that repeat each month');
  await rep.getByText('Add a repeated cost').click();
  await rep.getByLabel('Who was paid').fill(`Mail plan ${k}`); await rep.getByLabel('What for').fill('Mail'); await rep.getByLabel('Amount').fill('20'); await rep.getByLabel('Day of the month').fill('3');
  await shot(page, 'expenses-finance');
  await rep.getByRole('button', { name: 'Save the repeated cost' }).click();
  const row = page.getByRole('row').filter({ hasText: `Mail plan ${k}` }).filter({ has: page.getByRole('button', { name: 'Stop it' }) });
  await expect(row).toBeVisible();
  await checkPage(page, `/staff/expenses?on=${id()}`);
  await noOverflow(page);
  await row.getByRole('button', { name: 'Stop it' }).click();
  await expect(row).toHaveCount(0);
});

test('reports: money made and cost by project for Finance, the same in the CSV, and not for Sales', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, 'finance');
  const k = key(), i = invoice(k, 9, '300');
  pay(i.id, '300', `9${k}`);
  door('finance', 'staff_do', 'expense_add', { supplier: `Host ${k}`, what: 'Servers', account: sql(`select code from app.ledger_account where code = '6100'`), currency: 'usd', amount: '50', spent_on: sql(`select (now() at time zone 'America/Toronto')::date`), payer: 'bank' });
  await page.goto('/staff/reports');
  const c = card(page, 'Money made and cost by project');
  await expect(c.getByText('Invoices without a project').first()).toBeVisible();
  await expect(c.getByText('Company costs').first()).toBeVisible();
  await checkPage(page, '/staff/reports');
  await noOverflow(page);
  await shot(page, 'reports');
  const [file] = await Promise.all([page.waitForEvent('download'), c.getByRole('link', { name: 'Download (CSV)' }).click()]);
  const csv = readFileSync(await file.path(), 'utf8').trim().split('\r\n'), month = sql(`select to_char(now() at time zone 'America/Toronto', 'YYYY-MM')`);
  expect(csv[0]).toBe('month,project,name,currency,received,refunded,hst,made,cost,left');
  const made = sql(`select (sum(amount_cents) / 100.0)::numeric(12,2) from app.payment y join app.invoice i on i.number = y.reference where y.kind in ('manual', 'crypto') and i.project_id is null and y.currency = 'usd' and to_char(y.created_at at time zone 'America/Toronto', 'YYYY-MM') = '${month}'`);
  expect(csv.find((l) => l.startsWith(`${month},,Invoices without a project,USD`))!.split(',')[4]).toBe(made);
  await page.goto('/staff/reports?from=2026-12&to=2020-01');
  await expect(page.getByText('Pick a first and a last month').first()).toBeVisible();
  await page.context().clearCookies();
  await signIn(page, 'sales');
  await page.goto('/staff/reports');
  await expect(page.getByRole('heading', { name: 'Funnel by week' })).toBeVisible();
  await expect(page.getByText('Money made and cost by project')).toHaveCount(0);
  expect((await page.request.get('/staff/reports/export')).status()).toBe(403);
});
