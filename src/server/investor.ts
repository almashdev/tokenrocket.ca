import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { investorCookie, investorFeed, investorLibrary, investorMe, investorNoticesRead, type FeedItem, type InvestorDeps, type InvestorMe, type Library } from '@almash/kit/investor';
import type { DeckUpdate } from '@almash/kit/learn';
import updates from '@/content/deck-updates.json';
import { rpc } from '@/lib/db/repo';
import { COMPANY, COMPANY_PLACE } from '@/lib/site-types';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { BRAND, investorHtml } from '@/emails/theme';
import { setting, site } from '@/lib/site';
import { requireStaff } from '@/server/staff-session';

// The investor portal (kit investor; reference platform release 50, 4300 and 4301): TokenRocket's own documents and
// release notes only. The database decides everything through app.investor(p_name, p).
export const BUSINESS = BRAND.name;
const SISTERS = ['CarmaCars', 'Ajar', 'EJAR', 'Boook', 'BuyBack', 'CleanGuys', 'Clean Guys', 'TokenRocket', 'PiggyBank', 'Zillions', 'AdRunners', 'Almash'].filter((b) => b !== BRAND.name);
let deps: InvestorDeps | null = null;
export function investorDeps(): InvestorDeps {
  deps ??= {
    slug: SLUG, base: '/investor', secure: env.appUrl.startsWith('https://'),
    fileSecret: (process.env.FILE_LINK_SECRET ?? '').trim() || env.sessionSecret || '',
    brand: { name: BRAND.name, origin: env.appUrl, accent: BRAND.accent, accentText: '#ffffff', footer: `TokenRocket, a brand of ${COMPANY}, ${COMPANY_PLACE}.`, contactEmail: 'investors@tokenrocket.ca' },
    call: async <T,>(name: string, p: Record<string, unknown>) => rpc<T>('investor', { p_name: name, p: await dressed(p) })
  };
  return deps!;
}
/** The kit writes the investor emails; they leave in the same frame as every other TokenRocket email. */
async function dressed(p: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (typeof p.html !== 'string' && !Array.isArray(p.rows)) return p;
  const s = await site(), ctx = { appUrl: env.appUrl, legalName: setting(s, 'brand.legal_name'), mailingAddress: setting(s, 'brand.mailing_address'), deskEmail: investorDeps().brand.contactEmail, complianceNote: setting(s, 'compliance.footer_note') };
  const one = (m: Record<string, unknown>) => (typeof m.html === 'string' ? { ...m, html: investorHtml(m.html, String(m.subject ?? 'Investor portal'), ctx) } : m);
  return Array.isArray(p.rows) ? { ...p, rows: (p.rows as Array<Record<string, unknown>>).map(one) } : one(p);
}
export async function requireInvestorAdmin(): Promise<string> { return (await requireStaff(true)).id; }
export const currentInvestor = cache(async (): Promise<{ me: InvestorMe; cookie: string } | null> => {
  const cookie = (await cookies()).get(investorCookie(investorDeps()))?.value ?? null;
  const me = await investorMe(investorDeps(), cookie);
  return me && cookie ? { me, cookie } : null;
});
export async function requireInvestor(): Promise<{ me: InvestorMe; cookie: string }> {
  const s = await currentInvestor();
  if (!s) redirect('/investor/sign-in');
  return s;
}
export const readLibrary = (cookie: string): Promise<Library> => investorLibrary(investorDeps(), cookie);
export const markNoticesRead = (cookie: string): Promise<void> => investorNoticesRead(investorDeps(), cookie);
export const investorFeedItems = (): FeedItem[] => investorFeed(updates as DeckUpdate[], { brands: SISTERS });
