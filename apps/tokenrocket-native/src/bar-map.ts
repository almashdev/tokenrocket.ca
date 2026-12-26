import type { BarMap } from '@almash/kit/native-app/bar-map';

// The buttons at the top of every tab and page, once for the whole app (the kit lays them out; TokenRocket has no phone line, so no
// Call). A page's own actions always stand in the menu. "start" shows only when more than one page is open.
const OPEN = { main: ['chat', 'share'], more: ['search', 'account', 'start'] };           // the website's pages
const PRIVATE = { main: ['chat'], more: ['account', 'start'] };                            // behind an emailed link or a sign-in: never shared
const STAFF = { main: ['alerts'], more: ['tasks', 'help', 'bug', 'start'] };
const tab = (...main: string[]) => ({ lead: ['portals'], main });
const site = tab('chat', 'search', 'account'), client = tab('chat', 'account'), staff = { ...tab('alerts'), more: ['tasks', 'help', 'bug'] };
export const BAR_MAP: BarMap = {
  tab: site, page: PRIVATE,
  'site:home': site, 'site:services': site, 'site:how': site, 'site:notes': site, 'site:more': site,
  'client:projects': client, 'client:updates': client, 'client:rewards': client, 'client:notifications': client, 'client:profile': client,
  'investor:home': tab(), 'investor:documents': tab(), 'investor:updates': tab(), 'investor:out': tab(),
  'staff:today': staff, 'staff:tasks': staff, 'staff:unanswered': staff, 'staff:alerts': { ...staff, main: [] }, 'staff:menu': staff,
  'admin:overview': staff, 'admin:clients': staff, 'admin:money': staff, 'admin:content': staff, 'admin:team': staff, 'admin:health': staff,
  ...Object.fromEntries(['about', 'cancellation-policy', 'careers', 'case-studies', 'compare', 'cost', 'crypto', 'crypto-list', 'faq', 'guide', 'how-we-work', 'in', 'notes', 'p', 'playbooks', 'privacy', 'reviews', 'services', 'terms', 'tools']
    .map((p) => [`/${p}/*`, OPEN])),
  '/': OPEN, '/contact': { main: ['chat'], more: ['search', 'account', 'start'] }, '/chat': { main: ['account'], more: ['start'] }, '/search': { main: ['chat'], more: ['account', 'start'] }, '/more': OPEN,
  '/account/*': PRIVATE, '/investor/*': { main: [], more: ['start'] }, '/my-request/*': PRIVATE, '/proposal/*': PRIVATE, '/pay/*': PRIVATE, '/review/*': PRIVATE, '/approve/*': PRIVATE, '/sign/*': PRIVATE, '/unsubscribe': PRIVATE, '/sign-in/*': PRIVATE,
  '/staff/*': STAFF, '/admin/*': STAFF
};
/** Where the buttons that open a page go, for this person. A page never offers itself. */
export function barLinks(path: string, roles: string[]): Record<'alerts' | 'tasks' | 'help' | 'bug' | 'chat' | 'search' | 'account', string | null> {
  const at = path.split(/[?#]/)[0]!, staff = roles.includes('staff'), to = (p: string, on = true) => (on && at !== p ? p : null);
  return { alerts: to('/staff/alerts', staff), tasks: to('/staff/tasks', staff), help: to('/staff/guide', staff), bug: to('/staff/bug-reports', staff), chat: to('/chat', !staff), search: to('/search'),
    account: roles.includes('client') ? to('/account/profile') : to('/account/sign-in', !roles.length) };
}
