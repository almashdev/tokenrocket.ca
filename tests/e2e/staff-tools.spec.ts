import { samplePdf } from '@almash/kit/sign-docs/sample';
import { expect, test } from '@playwright/test';
import { freshVisitor, signIn } from './helpers.ts';
import { seedPortal, sql } from './portal-pages.ts';
import { STAFF_ID } from './stack.ts';

// The shared staff tools, each used by a made-up person in every role that has it (almash REQ-046). Proven elsewhere and not
// repeated here: Sales answers a live chat (chat.spec.ts) and sends a document that two people sign (to-sign.spec.ts); every
// role opens each page of its menu and is sent away from the Admin's (staff.spec.ts). Left out on purpose: calls and their
// scripts (no phone line, CLAUDE.md), tips (no crew on site); townhall, interviews and leads across businesses are the hub's.
test.beforeEach(freshVisitor);

test('inbox: Admin, Sales and Delivery each answer a client; Finance is shown nobody\'s conversation', async ({ page }) => {
  await signIn(page, 'admin');
  seedPortal();
  const project = sql(`select id from app.project where number = 'TR-9701' or enquiry_id = '00000000-0000-4000-8000-00000000c002' limit 1`);
  for (const role of ['admin', 'sales', 'delivery'] as const) await test.step(role, async () => {
    await signIn(page, role);
    const asked = `When is the next call, ${role}?`, answer = `Tomorrow at ten, from ${role} (${page.viewportSize()!.width}).`;
    sql(`update app.project set sales_id = '${role === 'sales' ? STAFF_ID.sales : STAFF_ID.admin}', delivery_id = ${role === 'delivery' ? `'${STAFF_ID.delivery}'` : 'null'} where id = '${project}';
      insert into app.project_message (project_id, author, body) values ('${project}', 'client', '${asked}')`);
    await page.goto('/staff/unanswered');
    await expect(page.getByText(asked)).toBeVisible();
    sql('select app.inbox_wait_fill()');
    await page.goto('/staff/inbox');
    await expect(page.getByText(asked).filter({ visible: true }).first()).toBeVisible();
    await page.goto(`/staff/inbox?c=text:${project}`);
    await page.getByRole('button', { name: 'Project message', exact: true }).click();
    await page.getByLabel(/^Project message to/).fill(answer);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect.poll(() => sql(`select count(*) from app.project_message where body = '${answer}'`)).toBe('1');
    expect(sql(`select author || ':' || staff_id from app.project_message where body = '${answer}'`)).toBe(`staff:${STAFF_ID[role]}`);
    expect(sql(`select count(*) from app.email_job where code = 'client_staff_message' and data ->> 'message' = '${answer}'`), 'the client is told by email').toBe('1');
    await page.goto('/staff/unanswered');
    await expect(page.getByText(asked)).toHaveCount(0);
  });
  await signIn(page, 'finance');
  await page.goto('/staff/inbox');
  await expect(page.getByRole('heading', { name: 'You cannot open this page' })).toBeVisible();
});

test('live chat: an Admin takes a waiting chat and answers', async ({ page }) => {
  await signIn(page, 'admin');
  const token = sql(`select app.chat_open('{"page":"/faq","name":"Vera Visitor"}') ->> 'token'`);
  sql(`select app.chat_visitor_message('${token}', 'Can a person help me with a budget?'); select app.chat_handoff('${token}', 'Asked for a person')`);
  await page.goto('/staff/chat');
  await page.getByRole('button', { name: /Vera Visitor/ }).first().click();
  await page.getByRole('button', { name: 'Take this chat' }).dispatchEvent('click'); // the thread is drawn again as it polls
  await page.getByLabel('Reply', { exact: true }).fill('Yes, tell me your budget.');
  await page.getByRole('button', { name: 'Send', exact: true }).dispatchEvent('click');
  await expect.poll(() => sql(`select m.staff_id from app.chat_message m join app.chat_conversation c on c.id = m.conversation_id where c.token = '${token}' and m.body = 'Yes, tell me your budget.'`)).toBe(STAFF_ID.admin);
  await expect(page.getByText('Yes, tell me your budget.').last()).toBeVisible();
});

test('leads: the hottest open lead is first for Admin and Sales, and Finance cannot write to one', async ({ page }) => {
  sql(`delete from app.lead where name = 'Heat Example'; insert into app.lead (form, name, email, project_name, intent_score, intent_level, status, created_at) values
    ('contact', 'Heat Example', 'heat1@example.test', 'Heat hot', 97, 'hot', 'new', now() - interval '3 days'), ('contact', 'Heat Example', 'heat2@example.test', 'Heat warm', 45, 'warm', 'new', now() - interval '2 days'),
    ('contact', 'Heat Example', 'heat3@example.test', 'Heat cold', 0, 'cold', 'new', now()), ('contact', 'Heat Example', 'heat4@example.test', 'Heat won', 100, 'hot', 'won', now())`);
  const order = async () => (await page.locator('tbody tr a').allInnerTexts()).filter((t) => t.startsWith('Heat '));
  for (const role of ['admin', 'sales'] as const) {
    await signIn(page, role);
    await page.goto('/staff/leads');
    await expect(page.locator('tbody tr').first()).toContainText('Heat hot');
    expect(await order(), `the open pool of ${role}`).toEqual(['Heat hot', 'Heat warm', 'Heat cold']);
    await page.goto('/staff/leads?tab=all');
    await expect(page.locator('tbody tr').first()).toContainText('Heat hot');
  }
  await signIn(page, 'finance');
  const lead = sql(`select id from app.lead where project_name = 'Heat hot'`);
  await page.goto('/staff/leads?tab=quiet');
  await expect(page.getByRole('link', { name: /^Open pool/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gone quiet' })).toHaveCount(0);
  expect(() => sql(`select app.door('${STAFF_ID.finance}', 'aal2', 'staff_do', 'leads_follow_up', '{"ids":"${lead}"}')`)).toThrow(/Sales or an Admin write to leads/);
  expect(() => sql(`select app.door('${STAFF_ID.finance}', 'aal2', 'staff_do', 'lead_claim', '{"id":"${lead}"}')`)).toThrow(/Your role cannot do this/);
  sql(`delete from app.lead where name = 'Heat Example'`);
});

test('documents: Admin, Delivery and Finance each send a PDF and the customer signs it; another desk cannot open it', async ({ page, browser }) => {
  test.setTimeout(150_000);
  const pdf = Buffer.from(await samplePdf()), made: Record<string, string> = {};
  for (const role of ['admin', 'delivery', 'finance'] as const) await test.step(role, async () => {
    const title = `Terms from ${role}`, to = `signer-${role}-${Date.now().toString(36)}@example.test`;
    await signIn(page, role);
    await page.goto('/staff/to-sign');
    await page.getByLabel(/^PDF, up to/).setInputFiles({ name: 'terms.pdf', mimeType: 'application/pdf', buffer: pdf });
    await page.getByLabel(/^Title, as/).fill(title);
    await page.getByLabel('Full name').first().fill('Sam Signer');
    await page.getByLabel('Email').first().fill(to);
    await page.getByRole('button', { name: 'Upload and find the places' }).click();
    await expect(page.getByText(/^Found \d+ places/)).toBeVisible();
    await page.getByRole('button', { name: 'Send to be signed' }).click();
    await expect(page.getByTestId('doc-next')).toContainText('Waiting for their signature');
    made[role] = page.url();
    const ctx = await browser.newContext(), signer = await ctx.newPage();
    await signer.goto(/\/sign\/[0-9a-f]{64}/.exec(sql(`select html from app.notification_outbox where to_address = '${to}' and code = 'document_to_sign' limit 1`))![0]);
    await expect(signer.getByRole('heading', { level: 1 })).toHaveText(title);
    for (const f of await signer.locator('#sg-fill ~ label input:not([type=checkbox])').all()) if (!(await f.inputValue())) await f.fill('12 Sample Street');
    await signer.getByLabel(/^Your full name/).fill('Sam Signer');
    await signer.getByRole('checkbox').last().check();
    await signer.getByRole('button', { name: 'Sign and finish' }).click();
    await expect(signer.getByTestId('sign-done')).toBeVisible();
    await ctx.close();
    await expect(async () => { await page.reload(); await expect(page.getByRole('link', { name: 'Download the signed PDF' })).toBeVisible({ timeout: 2000 }); }).toPass({ timeout: 30_000 });
    expect(sql(`select status from app.sign_doc where id = '${made[role]!.split('/').pop()}'`)).toBe('signed');
  });
  await page.goto(made.delivery!);   // still Finance
  await expect(page.getByRole('heading', { name: 'You cannot open this page' })).toBeVisible();
  await expect(page.getByText('Terms from delivery')).toHaveCount(0);
});

test('prize game: an Admin writes the prize and switches it on, a visitor plays, Sales sees the lead with the code', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const prize = '5% off the first project', email = `player-${Date.now().toString(36)}@example.test`;
  await signIn(page, 'admin');
  try {
    await page.goto('/admin/settings?section=game');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Prize', { exact: true }).fill(prize);
    await page.getByLabel('Show the game on the site').check();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('status').filter({ hasText: /^Saved\.$/ })).toBeVisible();

    const ctx = await browser.newContext({ reducedMotion: 'reduce' }), player = await ctx.newPage();
    await player.goto('/faq');
    await player.getByTestId('cookie-ok').click();
    const game = player.getByRole('dialog', { name: 'Guess the cookies' });
    await game.getByTestId('game-action').click({ timeout: 40_000 });   // it opens by itself after 12 seconds
    await expect(game.getByRole('heading', { name: `You won: ${prize}` })).toBeVisible();
    await game.getByLabel('Name', { exact: true }).fill('Polly Player');
    await game.getByLabel('Email', { exact: true }).fill(email);
    await game.getByRole('button', { name: 'Get my code' }).click();
    const code = await game.getByTestId('jar-code').innerText();
    expect(sql(`select g.code from app.game_play g join app.lead l on l.id = g.lead_id where l.email = '${email}'`)).toBe(code);
    await ctx.close();

    await signIn(page, 'sales');
    await page.goto(`/staff/leads/${sql(`select id from app.lead where email = '${email}'`)}`);
    await expect(page.getByText(`Prize game: ${prize} (code ${code}`)).toBeVisible();
  } finally { sql(`update app.setting set value = 'false' where key = 'game.on'; update app.setting set value = '""' where key = 'game.prize'`); }
});
