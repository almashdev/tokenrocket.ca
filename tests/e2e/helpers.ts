import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { CONTROL_PORT } from './stack.ts';

export const PUBLIC_PAGES = ['/', '/services', '/services/token-launch-strategy', '/services/community-growth', '/contact', '/careers', '/privacy', '/terms', '/about', '/faq', '/guide', '/how-we-work', '/tools', '/tools/launch-readiness', '/tools/launch-timeline', '/tools/unlock-schedule', '/playbooks', '/playbooks/crypto-marketing-rules-by-region', '/playbooks/zealy-vs-galxe', '/compare', '/crypto', '/crypto/uniswap', '/crypto-list/b', '/in', '/in/canada-ontario-toronto', '/notes', '/cancellation-policy', '/account/sign-in'];

/** One h1, nothing wider than the screen, no serious accessibility problem, no request to another host. */
export async function checkPage(page: Page, path: string, o: { thirdParty?: boolean } = {}): Promise<void> {
  const foreign: string[] = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') foreign.push(u.hostname); });
  const res = await page.goto(path, { waitUntil: 'networkidle' });
  expect(res?.status(), `${path} status`).toBe(200);
  await expect(page.locator('h1'), `${path} has exactly one h1`).toHaveCount(1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `${path} does not scroll sideways`).toBeLessThanOrEqual(1);
  const axe = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ").slice(0, 300)}`), `${path} accessibility`).toEqual([]);
  if (!o.thirdParty) expect(foreign, `${path} loads nothing third-party`).toEqual([]);
}

/** Every test comes from one address, and a whole run is faster than an hour: each test starts as a visitor who has tried nothing yet. */
export const freshVisitor = (): void => { execFileSync('psql', [process.env.DATABASE_URL!, '-v', 'ON_ERROR_STOP=1', '-qc', 'delete from app.rate_limit_hits where true'], { stdio: 'ignore' }); };

/** Signs in through the fake hub as the role (the hub's two-step sign-in is part of its assertion). */
export async function signIn(page: Page, role: 'admin' | 'sales' | 'delivery' | 'finance'): Promise<void> {
  await page.context().clearCookies();
  const r = await fetch(`http://127.0.0.1:${CONTROL_PORT}/role/${role}`, { method: 'POST' });
  expect(r.status).toBe(204);
  await page.goto('/sso/start');
  await expect(page).toHaveURL(/\/staff$/);
  await closeNews(page);
}

/** What's new opens by itself on a person's first visit: closed here, so it is not in the way of the next click. */
export async function closeNews(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  if (await page.getByTestId('whats-new').isVisible()) {
    await page.getByTestId('whats-new-body').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    // the next page must not open before this is saved, or the pop-up is back on it
    await Promise.all([page.waitForResponse((r) => r.request().method() === 'POST'), page.getByTestId('whats-new-dismiss').click()]);
  }
  await expect(page.getByTestId('whats-new')).toBeHidden();
}

/** Release 46 port: nothing on the page runs past the right edge (the element that does is named). */
export async function noOverflow(page: Page): Promise<void> {
  const net = await page.addStyleTag({ content: 'html, body { overflow-x: visible !important; }' });
  const { over, wide } = await page.evaluate(() => {
    const w = window.innerWidth;
    const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 0.5 && !e.closest('[aria-hidden="true"]'))
      .filter((e, _i, all) => !all.some((o) => o !== e && e.contains(o))).slice(0, 5)
      .map((e) => `${e.tagName.toLowerCase()} right=${Math.round(e.getBoundingClientRect().right)} "${(e.textContent ?? '').trim().slice(0, 40)}"`);
    return { over: document.documentElement.scrollWidth - w, wide };
  });
  await net.evaluate((e) => (e as Element).remove());
  expect(over, `horizontal overflow in px; past the edge: ${wide.join(' | ') || 'none found'}`).toBeLessThanOrEqual(0);
}

/** On a phone a table is a list of cards, so none of it is hidden behind a sideways scroll (REQ-028). */
export async function tablesFit(page: Page): Promise<void> {
  const cut = await page.evaluate(() => [...document.querySelectorAll('main [role=group][aria-label^="Table:"], main table')].filter((e) => { const box = e.tagName === 'TABLE' ? e.parentElement! : e; return box.scrollWidth > box.clientWidth + 1; }).map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 60)));
  expect(cut, 'tables cut off on a phone').toEqual([]);
}

/** Release 46 port: an open panel (menu, dialog, sheet) is inside the window and nothing in it passes either side. */
export async function panelFits(page: Page, panel: ReturnType<Page['locator']>): Promise<void> {
  await expect(panel).toBeVisible();
  const { box, wide } = await panel.evaluate((root) => {
    const w = window.innerWidth; const r = root.getBoundingClientRect();
    const wide = [...root.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > w + 0.5 || b.left < -0.5); })
      .filter((e, _i, all) => !all.some((o) => o !== e && e.contains(o))).slice(0, 5).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent ?? '').trim().slice(0, 30)}"`);
    return { box: r.left >= -0.5 && r.right <= w + 0.5 ? null : `the panel ${Math.round(r.left)}..${Math.round(r.right)} in ${w}`, wide };
  });
  expect(box, 'the panel inside the window').toBeNull();
  expect(wide, 'nothing inside the panel past the edge').toEqual([]);
}

/** Release 46 port: each label in the row stays inside its own button or link (it wraps). */
export async function labelsInButtons(page: Page, row: string): Promise<void> {
  const out = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} a, ${sel} button`)].filter((b) => (b as HTMLElement).offsetParent).map((b) => {
    const r = b.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(b); const t = range.getBoundingClientRect();
    return t.width > 1 && (t.left < r.left - 0.5 || t.right > r.right + 0.5 || r.right > window.innerWidth + 0.5) ? `"${(b.textContent ?? '').trim()}"` : null;
  }).filter(Boolean), row);
  expect(out, 'labels past their button').toEqual([]);
}
