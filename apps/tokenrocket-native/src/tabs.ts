// Which tab of which portal a route is, so a link or a tapped alert that names a tab switches to it instead of opening a
// second copy on top. Pure (src/tabs.test.ts holds it against src/portals).
export type Tab = { portal: string; tab: string };
const PORTALS: Array<{ portal: string; role: string; tabs: Record<string, string> }> = [
  { portal: 'site', role: 'public', tabs: { '/services': 'services', '/how-we-work': 'how', '/notes': 'notes', '/more': 'more' } },
  { portal: 'client', role: 'client', tabs: { '/account': 'projects', '/account/updates': 'updates', '/account/rewards': 'rewards', '/account/notifications': 'notifications', '/account/profile': 'profile' } },
  { portal: 'investor', role: 'investor', tabs: { '/investor': 'home', '/investor/documents': 'documents', '/investor/updates': 'updates' } },
  { portal: 'staff', role: 'staff', tabs: { '/staff': 'today', '/staff/tasks': 'tasks', '/staff/unanswered': 'unanswered', '/staff/alerts': 'alerts' } },
  { portal: 'admin', role: 'admin', tabs: { '/admin': 'overview', '/admin/clients': 'clients', '/admin/hub/money': 'money', '/admin/hub/content': 'content', '/admin/hub/team': 'team', '/admin/hub/health': 'health' } }
];
/** The tab this person has for exactly this path, or null. A path with a query (one row, a filter) is a page of its own. */
export function tabFor(to: string, roles: string[]): Tab | null {
  for (const p of PORTALS) if (Object.hasOwn(p.tabs, to) && (p.role === 'public' || roles.includes(p.role))) return { portal: p.portal, tab: p.tabs[to]! };
  return null;
}
