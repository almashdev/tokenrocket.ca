import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { checkPage, closeNews, freshVisitor, noOverflow, signIn } from './helpers.ts';
import { sql } from './portal-pages.ts';
import { STAFF_ID } from './stack.ts';

test.beforeEach(freshVisitor);

// REQ-115: a person in Sales writes their page and publishes it; a visitor sees it and sends the form; the lead is that
// person's; an Admin takes it down and it is gone. Then the full page: a domain of their own.
const sales = STAFF_ID.sales!, back = `/staff/my-page`;
const wipe = () => sql(`delete from app.personal_page where subject = '${sales}'; delete from app.plan_subscription where subject = '${sales}'; update app.setting set value = '""' where key = 'pages.domain_target'`);
const page404 = async (page: Page, path: string) => expect((await page.request.get(path)).status(), path).toBe(404);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('a sales page: written, published, an enquiry is theirs, taken down', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const tag = test.info().project.name, handle = `jordan-${tag}`, email = `page-${tag}@example.test`;
  wipe();
  await signIn(page, 'sales');
  await page.goto(back);
  await closeNews(page);
  await page.getByLabel('Name', { exact: true }).fill('Jordan Lee');
  await page.getByLabel(/^Address/).fill('admin');
  await page.getByLabel(/^Headline/).fill('Launch plans for new tokens');
  await page.getByLabel(/^About you/).fill('I plan launches with small teams.\nWrite to me about yours.');
  await page.getByLabel('Community Growth').check();
  await page.getByRole('button', { name: 'Save my page' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'taken' })).toBeVisible();   // a reserved address; what was typed is still there
  await expect(page.getByLabel(/^Headline/)).toHaveValue('Launch plans for new tokens');
  await page.getByLabel(/^Address/).fill(handle);
  await page.getByRole('button', { name: 'Save my page' }).click();
  await expect(page.getByText('Not published')).toBeVisible();
  await page404(page, `/p/${handle}`);
  // a text that says it is a picture is refused; a picture becomes a square JPG
  const send = (buffer: Buffer, key: string) => page.request.post('/api/staff/page-photo', { headers: { origin: new URL(page.url()).origin, 'idempotency-key': key }, multipart: { file: { name: 'me.png', mimeType: 'image/png', buffer } } });
  const refused = await send(Buffer.from('not a picture'), randomUUID());
  expect([refused.status(), (await refused.json()).message]).toEqual([422, 'Only a JPG or PNG photo can be used.']);
  // the photo goes behind the person: they are on another page before it arrives, and it is there when they come back
  let go = () => {};
  const held = new Promise<void>((r) => { go = r; });
  await page.route('**/api/staff/page-photo', async (r) => { await held; await r.continue(); });
  await page.getByTestId('page-photo-input').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByRole('button', { name: 'Choose a photo' })).toBeDisabled();
  await page.getByRole('banner').getByRole('link', { name: /^Alerts/ }).click();
  await expect(page).toHaveURL(/\/staff\/alerts/);
  await expect(page.getByTestId('upload-tray')).toContainText('Sending 1 photo');
  go();
  await expect(page.getByTestId('upload-tray')).toHaveCount(0);
  await page.unroute('**/api/staff/page-photo');
  await page.goto(back);
  await expect(page.getByRole('img', { name: 'Your photo' })).toBeVisible();
  await page404(page, `/p/${handle}/photo`);
  await page.getByRole('button', { name: 'Publish my page' }).click();
  await expect(page.getByText('Published', { exact: true })).toBeVisible();
  await checkPage(page, back);
  await noOverflow(page);

  // the visitor: from About to the page, then the form; a second enquiry from another form reaches the same person
  const visitor = await (await browser.newContext({ viewport: page.viewportSize() })).newPage();
  await visitor.goto('/about');
  await visitor.getByRole('link', { name: /Jordan Lee/ }).click();
  await expect(visitor).toHaveURL(new RegExp(`/p/${handle}$`));
  await checkPage(visitor, `/p/${handle}`);
  await noOverflow(visitor);
  await expect(visitor.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`/p/${handle}$`));
  expect(await visitor.locator('script[type="application/ld+json"]').allTextContents().then((x) => x.join())).toContain('"ProfilePage"');
  await expect(visitor.getByRole('main').getByRole('link', { name: 'Community Growth' })).toBeVisible();
  expect((await visitor.request.get(`/p/${handle}/photo`)).headers()['content-type']).toBe('image/jpeg');
  const listed = async () => (await (await page.request.get('/sitemaps/pages.xml')).text()).includes(`/p/${handle}<`);
  expect(await listed(), 'in the sitemap while it is live').toBe(true);
  await visitor.getByLabel('Name', { exact: true }).fill('Vera Example');
  await visitor.getByRole('button', { name: 'Continue' }).click();
  await expect(visitor.getByRole('alert').filter({ hasText: 'your email address' })).toBeVisible();
  await visitor.getByLabel('Email', { exact: true }).fill(email);
  await visitor.getByLabel('Project Name').fill(`Comet ${tag}`);
  await visitor.getByLabel('Project Stage').selectOption('pre-launch');
  await visitor.getByLabel('Budget Range').selectOption('50k-100k');
  await visitor.getByRole('button', { name: 'Continue' }).click();
  await visitor.getByLabel('Message').fill('Can you plan our launch?');
  await visitor.getByRole('button', { name: 'Start a Project' }).click();
  await expect(visitor.getByRole('status').filter({ hasText: 'Jordan will be in touch' })).toContainText('Your reference is TR-');
  expect(sql(`select owner_id || ' ' || source from app.lead where email = '${email}'`)).toBe(`${sales} page:${handle}`);
  const later = await visitor.request.post('/api/capture', { data: { name: 'Vera Example', email: `later-${email}`, project_name: 'Second', stage: 'pre-launch', budget_band: '25k-50k', form: 'contact' } });
  expect(later.ok()).toBeTruthy();
  expect(sql(`select owner_id from app.lead where email = 'later-${email}'`)).toBe(sales);
  await visitor.context().close();

  // the Admin takes it down: gone at once, for the site's lists too, and the person reads why
  await signIn(page, 'admin');
  await page.goto('/admin/pages');
  await closeNews(page);
  await expect(page.getByText(`/p/${handle}`)).toBeVisible();
  await page.getByLabel('Reason (the person reads it)').first().fill('The photo is not of a person');
  await page.getByRole('button', { name: 'Take it down' }).first().click();
  await expect(page.getByText('Taken down')).toBeVisible();
  await page404(page, `/p/${handle}`);
  await page404(page, `/p/${handle}/photo`);
  expect(await listed()).toBe(false);
  await page.goto('/about');
  await expect(page.getByText('Meet the team')).toHaveCount(0);
  await signIn(page, 'sales');
  await page.goto(back);
  await expect(page.getByText('The photo is not of a person')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish my page' })).toHaveCount(0);
  wipe();
});

test('the full page: an Admin gives it, the own domain shows the page and nothing else', async ({ page, request, baseURL }) => {
  const tag = test.info().project.name, handle = `robin-${tag}`, domain = `${handle}.example.test`;
  wipe();
  const door = (who: string, call: string, name: string, p: string) => sql(`select app.door('${who}', 'aal2', '${call}', '${name}', '${p}')`);
  sql(`update app.setting set value = '"pages.example.test"' where key = 'pages.domain_target'`);
  await signIn(page, 'sales');
  door(sales, 'staff_do', 'page_save', `{"handle":"${handle}","name":"Robin Ray","items":[]}`);
  door(sales, 'staff_do', 'page_publish', '{"live":"on"}');
  await page.goto(back);
  await expect(page.getByText('Your own web address')).toHaveCount(0);
  await signIn(page, 'admin');
  await page.goto('/admin/pages');
  await closeNews(page);
  await page.getByRole('button', { name: 'Give the full page' }).first().click();
  await expect(page.getByText('Yes, with no end date')).toBeVisible();
  await signIn(page, 'sales');
  await page.goto(back);
  await page.getByLabel(/^Your domain/).fill(domain);
  await page.getByRole('button', { name: 'Save the domain' }).click();
  await expect(page.getByText(`_page-verify.${domain}`)).toBeVisible();
  await checkPage(page, back);
  await noOverflow(page);
  const at = (path: string, host = domain) => request.get(path, { headers: { host, 'x-forwarded-host': host }, maxRedirects: 0 });
  expect((await at('/')).status(), 'not proven yet').toBe(404);
  expect((await request.get(`/internal/tls-allowed?domain=${domain}`)).status()).toBe(404);
  sql(`update app.personal_page set domain_verified_at = now() where custom_domain = '${domain}'`);
  expect((await request.get(`/internal/tls-allowed?domain=${domain}`)).status()).toBe(200);
  const own = await at('/'), html = await own.text();
  expect(own.status()).toBe(200);
  expect(html).toContain('Robin Ray');
  expect(html).toContain(`${baseURL}/p/${handle}#write`);
  expect(html).not.toContain('Powered by');
  for (const path of ['/staff', '/contact', `/p/${handle}`]) { const r = await at(path); expect([r.status(), new URL(r.headers().location!, baseURL).href]).toEqual([307, `${baseURL}${path}`]); }
  wipe();
});
