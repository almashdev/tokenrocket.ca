import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { investorCookie, investorFeed, investorLibrary, investorMe, investorNoticesRead, type FeedItem, type InvestorDeps, type InvestorMe, type Library } from '@almash/kit/investor';
import type { DeckUpdate } from '@almash/kit/learn';
import updates from '@/content/deck-updates.json';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { BRAND } from '@/emails/theme';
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
    brand: { name: BRAND.name, origin: env.appUrl, accent: BRAND.panel, accentText: '#f5f5f5', footer: 'TokenRocket, a brand of Almash Corp, Toronto, Ontario, Canada.', contactEmail: 'investors@tokenrocket.ca' },
    call: <T,>(name: string, p: Record<string, unknown>) => rpc<T>('investor', { p_name: name, p })
  };
  return deps!;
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
