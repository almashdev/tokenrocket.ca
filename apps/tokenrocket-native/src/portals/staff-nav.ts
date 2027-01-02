// The staff menu in the app: the website portal's pages and roles (a test compares them with src/features/portal), in the same
// groups, with the daily pages first. Pure, so node --test reads it.
type Page = [label: string, path: string, roles: string[]];
const SALES = ['admin', 'sales'], MONEY = ['admin', 'finance'];
export const STAFF_GROUPS: Array<{ title: string; pages: Page[] }> = [
  { title: 'Today', pages: [['Today', '/staff', []], ['Tasks', '/staff/tasks', []], ['Unanswered', '/staff/unanswered', []], ['Inbox', '/staff/inbox', ['admin', 'sales', 'delivery']], ['Live chat', '/staff/chat', SALES], ['Alerts', '/staff/alerts', []]] },
  { title: 'Clients and leads', pages: [['Leads', '/staff/leads', SALES], ['Enquiries', '/staff/enquiries', []], ['Lead origins', '/staff/leads/origins', SALES], ['Referrals', '/staff/referrals', ['admin', 'sales', 'finance']]] },
  { title: 'Projects', pages: [['Projects', '/staff/projects', []], ['Results reports', '/staff/client-reports', []], ['Documents to sign', '/staff/to-sign', []], ['Data checks', '/staff/data-checks', []], ['Discount codes', '/staff/discount-codes', SALES], ['Reviews', '/staff/reviews', ['admin', 'sales', 'delivery']], ['Case studies', '/staff/case-studies', ['admin', 'sales', 'delivery']]] },
  { title: 'Money', pages: [['Money', '/staff/money', MONEY], ['Invoices', '/staff/invoices', MONEY], ['Payments', '/staff/payments', MONEY], ['Approvals', '/staff/approvals', MONEY], ['Accounting', '/staff/accounting', MONEY], ['Expenses', '/staff/expenses', []]] },
  { title: 'Growth', pages: [['Live now', '/staff/live', []], ['Visitors', '/staff/visitors', SALES], ['Social', '/staff/social', SALES], ['My page', '/staff/my-page', SALES], ['Reports', '/staff/reports', ['admin', 'sales', 'finance']]] },
  { title: 'Team and learning', pages: [['Activity', '/staff/activity', []], ['Notifications', '/staff/notifications', []], ['Guide', '/staff/guide', []], ['Academy', '/staff/academy', []], ['Agents', '/staff/agents', ['sales', 'delivery', 'finance']], ['Bug reports', '/staff/bug-reports', []]] }
];
export const STAFF_NAV: Page[] = STAFF_GROUPS.flatMap((g) => g.pages);
/** The groups a role sees, only the pages it may open and that match the words typed; an empty group is left out. */
export function menuFor(role: string, find = ''): Array<{ title: string; pages: Page[] }> {
  const t = find.trim().toLowerCase();
  return STAFF_GROUPS.map((g) => ({ ...g, pages: g.pages.filter(([label, , roles]) => (!roles.length || roles.includes(role)) && (!t || `${label} ${g.title}`.toLowerCase().includes(t))) })).filter((g) => g.pages.length);
}
export const navFor = (role: string): Page[] => menuFor(role).flatMap((g) => g.pages);
