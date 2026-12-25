import { checkItems, type Item } from '@almash/kit/search';
import { FIXED_PAGES, teamPages, workPages } from '../../lib/pages.ts';
import { PLAYBOOKS, playbookPath } from '../playbooks/index.ts';
import type { SiteData } from '../../lib/site-types.ts';

export const GROUPS = { services: 'Services', pages: 'Pages', portals: 'Sign in' } as const;

/** A whole sentence when it fits, else whole words and three dots. */
const short = (t: string, n = 90) => (t.length <= n ? t : `${t.slice(0, n - 3).replace(/[\s,.:;]+\S*$/, '')}...`);

/** The public search list: pages, one entry per service, and the sign-in doors. Words in `w` are what people type. */
export function searchItems(s: Pick<SiteData, 'services' | 'case_studies' | 'reviews' | 'team'>): Item[] {
  const pages: Item[] = [...FIXED_PAGES.filter((p) => p.path !== '/'), ...workPages(s), ...teamPages(s)].map((p) => ({ t: p.label, s: short(p.description), h: p.path, g: 'pages', ...(p.path.startsWith('/tools') ? { w: 'free tool planner calculator checklist vesting cliff calendar' } : {}) }));
  const services: Item[] = s.services.map((v) => ({ t: v.title, s: short(v.seo_description), h: `/services/${v.slug}`, g: 'services' }));
  const books: Item[] = PLAYBOOKS.map((p) => ({ t: p.title, s: short(p.description), h: playbookPath(p.slug), g: 'pages', w: `playbook guide how to ${p.label} ${p.sections.map((x) => x.heading).join(' ')}`.toLowerCase().slice(0, 300) }));
  const doors: Item[] = [
    { t: 'Client sign in', s: 'Follow your project, proposals and invoices', h: '/account/sign-in', g: 'portals', w: 'login log in account portal client' }
  ];
  const items = [{ t: 'Home', s: 'TokenRocket Web3 marketing agency', h: '/', g: 'pages' } as Item, ...services, ...pages, ...books, ...doors];
  const bad = checkItems(items, GROUPS);
  if (bad.length) throw new Error(`search list: ${bad.join('; ')}`);
  return items;
}
