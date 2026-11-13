import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { CONTROL_PORT } from './stack.ts';

export const PUBLIC_PAGES = ['/', '/services', '/services/token-launch-strategy', '/services/community-growth', '/contact', '/careers', '/privacy', '/terms'];
export const STAFF_PAGES = ['/staff', '/staff/enquiries', '/staff/calls', '/staff/alerts', '/staff/activity'];
export const SALES_PAGES = ['/staff/leads', '/staff/visitors'];
export const ADMIN_PAGES = ['/admin/settings', '/admin/seo', '/admin/redirects', '/admin/alerts', '/admin/stats', '/admin/emails', '/admin/team', '/admin/audit', '/admin/health'];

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

/** Signs in through the fake hub as the role (the hub's two-step sign-in is part of its assertion). */
export async function signIn(page: Page, role: 'admin' | 'sales' | 'delivery' | 'finance'): Promise<void> {
  await page.context().clearCookies();
  const r = await fetch(`http://127.0.0.1:${CONTROL_PORT}/role/${role}`, { method: 'POST' });
  expect(r.status).toBe(204);
  await page.goto('/sso/start');
  await expect(page).toHaveURL(/\/staff$/);
}
