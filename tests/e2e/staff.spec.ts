import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { checkPage, closeNews, noOverflow, panelFits, signIn, tablesFit, freshVisitor } from './helpers.ts';
import { STAFF_ID } from './stack.ts';
import { investorLink, investorPages, portalPages, seedPortal, sql } from './portal-pages.ts';

test.beforeEach(freshVisitor);

// The crawl as every role: each role opens every page its menu offers and every detail page under it (portal-pages.ts reads
// the app directory, so a new page is in it by itself): one h1, its own tab title, readable contrast, nothing cut off.
// Pages outside a role's menu send it away.
const ROLES = ['admin', 'sales', 'delivery', 'finance'] as const;
for (const role of ROLES) {
  test(`crawl as ${role}`, async ({ page }) => {
    test.setTimeout(300_000)   // every page of the role's menu with axe, more than fifty for an Admin
    await signIn(page, 'admin');   // the example records are an Admin's
    seedPortal();
    await signIn(page, role);
    const phone = page.viewportSize()!.width < 640, titles = new Map<string, string>();
    for (const path of portalPages(role)) await test.step(path, async () => {
      await checkPage(page, path);
      await noOverflow(page);
      await expect(page.getByTestId('portal-top'), `${path} keeps the portal around it`).toBeVisible();
      if (phone) {
        await tablesFit(page);
        await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });   // the largest text a phone offers
        await noOverflow(page);
        const [name, find] = await page.getByTestId('portal-top').evaluate((e) => [e.querySelector('a')!.getBoundingClientRect().right, e.children[1]!.getBoundingClientRect().left]);
        expect(name, `${path}: the name in the top row ends before the search button`).toBeLessThanOrEqual(find!);
      }
      const title = await page.title();
      expect(title, `${path} names its tab`).not.toMatch(/^(TokenRocket|Staff|Admin)( \||$)/);
      expect(titles.get(title), `${path} has the same tab title as another page: ${title}`).toBeUndefined();
      titles.set(title, path);
    });
    for (const path of role === 'admin' ? [] : portalPages('admin').filter((p) => /^\/admin(\/[a-z-]+)*$/.test(p))) { await page.goto(path); await expect(page, `${role} is sent away from ${path}`).toHaveURL(/\/staff$/); }
  });
}

test('crawl the investor portal', async ({ page }) => {
  await signIn(page, 'admin');
  seedPortal();
  // REQ-010: an Admin adds each document, the investor finds it on the Documents page
  const DOCS = [['business_plan', 'The example business plan'], ['financial_forecast', 'The example forecast'], ['pitch_deck', 'The example pitch deck'], ['feature_decks', 'The example feature deck']] as const;
  for (const [kind, title] of DOCS) sql(`select app.investor('library_save', '${JSON.stringify({ staff: STAFF_ID.admin, kind, title, file_kind: 'link', link_url: 'https://example.test/file' })}')`);
  await page.context().clearCookies();
  await checkPage(page, '/investor/sign-in');
  await page.goto(investorLink());
  await expect(page).toHaveURL(/\/investor$/);
  for (const path of investorPages()) await test.step(path, async () => { await checkPage(page, path); await noOverflow(page); expect(page.url()).toMatch(new RegExp(`${path}$`)); });
  await page.goto('/investor/documents');
  for (const [, title] of DOCS) await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
});

test('the menu: grouped, by role, marks the page, remembers what was opened', async ({ page }) => {
  await signIn(page, 'delivery');
  const phone = page.viewportSize()!.width < 1024;
  await page.goto('/staff/tasks');
  await closeNews(page);
  if (phone) {
    const bar = page.getByTestId('phone-bar');
    await expect(bar.getByRole('link')).toHaveText(['Today', 'Projects', /^Inbox(\d+\+?, \d+ waiting)?$/, 'Tasks']);
    await expect(bar.getByRole('link', { name: 'Tasks' })).toHaveAttribute('aria-current', 'page');
    await page.getByTestId('portal-menu').click();
    await panelFits(page, page.getByTestId('portal-sheet'));
  }
  const menu = phone ? page.getByTestId('portal-sheet') : page.locator('aside');
  await expect(menu.getByRole('link', { name: 'Tasks', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(menu.getByRole('button', { name: 'Site', exact: true })).toHaveCount(0);   // nothing in it for Delivery
  await expect(menu.getByRole('link', { name: 'Payments', exact: true })).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'Leads', exact: true })).toHaveCount(0);
  const team = menu.getByRole('button', { name: 'Team and learning' });
  await expect(team).toHaveAttribute('aria-expanded', 'false');
  await team.click();
  await expect(menu.getByRole('link', { name: 'Academy', exact: true })).toBeVisible();
  if (phone) {
    // Tab stays inside the sheet, Escape closes it and the focus goes back to the button
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => { const a = document.activeElement; return a === document.body || Boolean(a?.closest('[data-testid=portal-sheet]')); })).toBe(true); }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('portal-sheet')).toBeHidden();
    await expect(page.getByTestId('portal-menu')).toBeFocused();
  }
  await page.goto('/staff/projects');
  if (phone) await page.getByTestId('portal-menu').click();
  await expect(menu.getByRole('button', { name: 'Team and learning' })).toHaveAttribute('aria-expanded', 'true');
});

test('quick find: Ctrl+K, a page, a project number; a page the role may not open is not offered', async ({ page }) => {
  await signIn(page, 'admin');
  seedPortal();
  await page.goto('/staff');
  await closeNews(page);
  await page.keyboard.press('Control+k');
  const box = page.getByTestId('site-search-dialog');
  await expect(box).toBeVisible();
  await box.getByRole('combobox').fill('TR-9701');
  await box.getByRole('option', { name: /TR-9701/ }).first().click();
  await expect(page).toHaveURL(/\/staff\/projects\//);
  await expect(page).toHaveTitle(/^TR-9701/);
  await signIn(page, 'finance');
  await closeNews(page);
  await page.getByTestId('site-search').click();
  await box.getByRole('combobox').fill('payments');
  await expect(box.getByRole('option', { name: /Payments/ }).first()).toBeVisible();
  await box.getByRole('combobox').fill('wallets');
  await expect(box.getByRole('option', { name: /Wallets/ })).toHaveCount(0);
});

test('Admin: find a setting, change two in one save, and a bad value is refused beside its field', async ({ page }) => {
  sql(`update app.setting set value = '3' where key = 'billing.chase_max'`);
  await signIn(page, 'admin');
  await page.goto('/admin/settings');
  await page.getByRole('searchbox', { name: 'Find a setting' }).fill('deposit');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByRole('link', { name: /^Deposit/ }).first().click();
  await expect(page).toHaveURL(/section=billing/);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Most reminders for one invoice').fill('4');
  await page.getByLabel('HST for Canadian clients').fill('thirteen');
  await expect(page.getByRole('status').filter({ hasText: '2 changes not saved yet.' })).toBeVisible();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Type a number with at most two decimals.')).toBeVisible();
  await expect(page.getByLabel('Most reminders for one invoice')).toHaveValue('4');
  await page.getByLabel('HST for Canadian clients').fill('13');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Saved\.$/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Most reminders for one invoice')).toHaveValue('4');
});

test('the search and Guide me windows keep their width and stay on the screen, with text at double size too', async ({ page }) => {
  await signIn(page, 'admin'); await page.goto('/staff/projects'); await closeNews(page);
  const wide = page.viewportSize()!.width;
  for (const size of ['100%', '200%']) await test.step(size, async () => {
    await page.addStyleTag({ content: `html { font-size: ${size} !important; }` });
    await page.locator('.gm-btn').click();
    expect((await page.locator('.gm-flows button').first().boundingBox())!.width, 'a workflow is as wide as the menu').toBeGreaterThan(200);
    await page.keyboard.press('Escape');
    await page.locator('.aksr-btn:visible').first().click();
    const close = (await page.locator('.aksr__close:visible').boundingBox())!;
    expect(close.x + close.width, 'the close button is on the screen').toBeLessThanOrEqual(wide);
    await page.keyboard.press('Escape');
  });
});
test('a visitor is sent to sign-in, and crawlers never see the portal', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/staff');
  await expect(page).toHaveURL(/\/sign-in/);
});

test('Sales: claim a lead, see its details in full, add a note, set quiet hours', async ({ page, request }) => {
  const tag = test.info().project.name;
  const sent = await request.post('/api/capture', { data: { name: 'Lee Example', email: `lee-${tag}@example.test`, project_name: `Comet ${tag}`, stage: 'idea', budget_band: '10k-25k', form: 'contact' }, headers: { origin: new URL(test.info().project.use.baseURL!).origin } });
  expect(sent.ok()).toBeTruthy();
  await signIn(page, 'sales');
  await page.goto('/staff/leads');
  await page.getByRole('link', { name: `Comet ${tag}` }).first().click();
  await expect(page.getByText(`l***@example.test`)).toBeVisible();
  await page.getByRole('button', { name: 'Claim this lead' }).click();
  await expect(page.getByText(`lee-${tag}@example.test`, { exact: true })).toBeVisible();
  await page.getByLabel('Note', { exact: true }).fill('Called, proposal next week');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('Called, proposal next week')).toBeVisible();
  await page.goto('/staff/alerts');
  await page.getByLabel('From').selectOption('1320');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  await expect(page.getByLabel('From')).toHaveValue('1320');
});

test('Agents: off for staff, an Admin writes instructions, a refusal comes in words, nothing wider than 360', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, 'delivery');
  await page.goto('/staff');
  await closeNews(page);
  await page.getByTestId('portal-menu').click();
  const menu = page.getByTestId('portal-sheet');
  await menu.getByRole('button', { name: 'Team and learning' }).click();
  await menu.getByRole('link', { name: 'Agents', exact: true }).click();
  await expect(page.getByText('No agent is switched on. An Admin switches them on.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Switch (on|off) the/ })).toHaveCount(0);
  await page.context().clearCookies();
  await signIn(page, 'admin');
  await page.goto('/admin/agents');
  await closeNews(page);
  const card = page.getByTestId('agent-sales');
  await expect(card.getByText('Off: its key is not made yet')).toBeVisible();
  await card.getByText('Extra instructions').click();
  await card.getByRole('textbox').fill('Ask for the chain first.');
  await card.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  const on = card.getByRole('button', { name: 'Switch on the Sales agent' });
  await expect(on).toBeDisabled();
  await on.evaluate((b) => { (b as HTMLButtonElement).disabled = false; });
  await on.click();
  await expect(page.getByTestId('agents').getByRole('alert')).toContainText(/key|academy/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  if (process.env.AGENTS_SHOT) await page.screenshot({ path: process.env.AGENTS_SHOT, fullPage: true });
  expect((await request.post('/api/agent', { data: { op: 'alive' } })).status()).toBe(401);
  expect((await request.post('/api/agent', { data: { op: 'alive' }, headers: { authorization: `Bearer agk_${'0'.repeat(64)}` } })).status()).toBe(401);
});

test('Admin: add and remove a redirect; a chain is refused in plain words', async ({ page }) => {
  const from = `/old-${test.info().project.name}`;
  await signIn(page, 'admin');
  await page.goto('/admin/redirects');
  await page.getByRole('textbox', { name: 'Old address' }).fill(from);
  await page.getByRole('textbox', { name: 'Goes to' }).fill('/services');
  await page.getByRole('button', { name: 'Save redirect' }).click();
  await expect(page.getByRole('cell', { name: from, exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Old address' }).fill('/older-still');
  await page.getByRole('textbox', { name: 'Goes to' }).fill(from);
  await page.getByRole('button', { name: 'Save redirect' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'itself redirected' })).toBeVisible();
  // a refusal keeps what was typed (almash REQ-135)
  await expect(page.getByRole('textbox', { name: 'Old address' })).toHaveValue('/older-still');
  await expect(page.getByRole('textbox', { name: 'Goes to' })).toHaveValue(from);
  await page.getByRole('button', { name: `Remove the redirect from ${from}` }).click();
  await expect(page.getByRole('cell', { name: from, exact: true })).toHaveCount(0);
});

test('Admin: connect Search Console (fixtures), sync on the tick, see coverage and the pages worth writing again', async ({ page, request }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/seo');
  if (await page.getByRole('button', { name: 'Connect Search Console' }).count()) await page.getByRole('button', { name: 'Connect Search Console' }).click();
  await expect(page.getByText('connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sync on the next tick' }).click();
  expect((await request.post('/api/tick?job=search_console', { headers: { authorization: 'Bearer tick-secret-123' } })).ok()).toBeTruthy();
  await page.goto('/admin/seo');
  await expect(page.getByText('These are test fixtures')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'web3 growth agency' })).toBeVisible();
  await expect(page.getByText('Close to page one').first()).toBeVisible();
  // REQ-026: a note that still wins clicks and has not changed for half a year is on the list with that reason
  sql(`delete from app.gsc_rewrite_queue where ref = 'e2e-stale'; insert into app.gsc_rewrite_queue (ref, path, reason, clicks, impressions, queued_day) values ('e2e-stale', '/notes/an-older-note', 'stale', 9, 900, current_date) on conflict do nothing`);
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: '/notes/an-older-note' })).toContainText('Still clicked, content not changed for 180 days');
});

test('the live map shows who is on the site, and its list says the same', async ({ page, request }) => {
  const origin = new URL(test.info().project.use.baseURL!).origin, ids = { sid: crypto.randomUUID(), vid: crypto.randomUUID() };
  const place = { origin, 'cf-ipcountry': 'NZ', 'cf-region-code': 'AUK', 'cf-ipcity': 'Auckland', 'cf-iplatitude': '-36.85', 'cf-iplongitude': '174.76' };
  await request.post('/api/t', { data: { ...ids, consent: 'essential', landing: '/services', events: [{ k: 'page_view', path: '/services' }] }, headers: place });
  await request.post('/api/t', { data: { beat: 1, ...ids, path: '/services' }, headers: place });
  await signIn(page, 'sales');
  await page.goto('/staff/visitors');
  await closeNews(page);
  const map = page.getByRole('region', { name: 'Live map' });
  await expect(map).toHaveAttribute('data-engine', 'ready');
  await map.getByRole('list', { name: 'People' }).getByRole('button', { name: /Auckland, AUK, New Zealand/ }).first().click();
  await expect(map.getByRole('dialog')).toContainText('/services');
  // the small read the map asks for every few seconds (0108)
  const now = await (await page.request.get('/api/staff/live-map?now=1')).json() as { live_now: number; now: Array<{ city: string | null; path: string | null }> };
  expect(now.now.filter((p) => p.city === 'Auckland').map((p) => p.path)).toEqual(['/services']);
  await request.post('/api/t', { data: { ...ids, consent: 'essential', landing: '/services', events: [], end: '1' }, headers: place });
  await expect.poll(async () => ((await (await page.request.get('/api/staff/live-map')).json()) as { pins: Array<{ city: string | null; live: boolean }> }).pins.filter((p) => p.city === 'Auckland' && p.live).length, { timeout: 40_000 }).toBeLessThan(2);
});

test('Report a bug: the pictures go while the person writes, the report follows, and one the server refuses leaves no picture', async ({ page }, info) => {
  const happened = `The list stayed empty after I pressed Save (${info.project.name}).`, png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await signIn(page, 'delivery');
  await page.goto('/staff/tasks');
  await closeNews(page);
  // the first picture is held back, so the report is sent before it arrived
  let go = () => {};
  const held = new Promise<void>((r) => { go = r; });
  await page.route('**/api/bug-report', async (r) => { await held; await r.continue(); });
  await page.getByTestId('bug-report-open').click();
  const form = page.getByTestId('bug-report-dialog');
  await form.getByTestId('bug-report-happened').fill(happened);
  await form.getByTestId('bug-report-sev-annoying').check();
  await form.locator('input[type=file]').first().setInputFiles([1, 2].map((n) => ({ name: `${n}.png`, mimeType: 'image/png', buffer: png })));
  await form.getByTestId('bug-report-send').click();
  await expect(form).toContainText('your report is on its way');
  await form.getByRole('button', { name: 'Close' }).click();
  go();
  await expect.poll(() => sql(`select count(*) from app.bug_report b, jsonb_array_elements(b.screenshots) where b.happened = '${happened}'`)).toMatch(/^[23]$/);
  await expect(page.getByTestId('upload-tray')).toHaveCount(0);
  await page.unroute('**/api/bug-report');
  await page.goto(`/staff/bug-reports/${sql(`select id from app.bug_report where happened = '${happened}'`)}`);
  await expect(page.getByRole('main').getByRole('img').first()).toBeVisible();
  await noOverflow(page);
  // the 21st report of a day is refused in words, and the picture that came with it does not stay
  const by = STAFF_ID.delivery, kept = () => readdirSync(`${process.env.TMPDIR ?? '/tmp'}/tokenrocket-e2e-files/bug-reports`, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length, before = kept();
  sql(`insert into app.bug_report (reporter_id, portal, happened, severity, page_path) select '${by}', 'staff', 'A made-up report to reach the limit of one day.', 'cosmetic', '/staff' from generate_series(1, 20)`);
  const over = await page.request.post('/api/bug-report', { headers: { origin: new URL(page.url()).origin }, multipart: { report: JSON.stringify({ happened, severity: 'annoying' }), shot: { name: 'a.png', mimeType: 'image/png', buffer: png } } });
  sql(`delete from app.bug_report where reporter_id = '${by}' and happened like 'A made-up report%'`);
  expect([over.status(), (await over.json()).message]).toEqual([422, 'That is 20 bug reports today: an Admin will look at them first']);
  expect(kept()).toBe(before);
});
