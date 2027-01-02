// The staff menu (REQ-028): the one list of portal pages, in groups, with who may open each. The sidebar, the phone bar,
// the quick find, the browser crawl and the phone app's own menu test read it, so a page is added here once. What a role
// may really do is decided by app.door and requireStaff; this only decides what is offered. Pure, so node --test reads it.
export type Role = "admin" | "sales" | "delivery" | "finance"
const ROLES: Array<[Role, string]> = [["admin", "Admin"], ["sales", "Sales"], ["delivery", "Delivery"], ["finance", "Finance"]]
export const roleName = (r: string): string => ROLES.find(([v]) => v === r)?.[1] ?? r
/** A line of the Team page: `role` is the hub's, `extra` the second one (0166), `now` the one they work in. */
export interface TeamRow { id: string; name: string; role: string; extra: string | null; now: string; me: boolean; owner: boolean; active: boolean; last_sign_in_at: string | null }
/** The second roles this person can get; none for an Admin, for somebody without access and for oneself. app.staff_role_set holds the rule. */
export const secondRoles = (p: TeamRow): Array<[Role, string]> => p.owner || p.me || !p.active || p.role === "admin" ? [] : ROLES.filter(([v]) => v !== "admin" && v !== p.role)
/** `roles` empty: every role. `words`: what people type in the quick find. */
export interface MenuItem { label: string; href: string; roles: Role[]; words?: string }
export interface MenuGroup { id: string; label: string; items: MenuItem[] }

const ADMIN: Role[] = ["admin"], SALES: Role[] = ["admin", "sales"], MONEY: Role[] = ["admin", "finance"]
export const MENU: MenuGroup[] = [
  { id: "today", label: "Today", items: [
    { label: "Today", href: "/staff", roles: [], words: "home start" },
    { label: "Admin home", href: "/admin", roles: ADMIN, words: "decide overview dashboard" },
    { label: "Unanswered", href: "/staff/unanswered", roles: [], words: "waiting reply" },
    { label: "Tasks", href: "/staff/tasks", roles: [], words: "to do todo" },
    { label: "Inbox", href: "/staff/inbox", roles: ["admin", "sales", "delivery"], words: "messages client conversation email chat form" },
    { label: "Live chat", href: "/staff/chat", roles: SALES, words: "visitor conversation" },
    { label: "Alerts", href: "/staff/alerts", roles: [], words: "quiet hours focus" },
    { label: "Live now", href: "/staff/live", roles: [], words: "this minute" },
    { label: "Activity", href: "/staff/activity", roles: [], words: "history log" }] },
  { id: "leads", label: "Clients and leads", items: [
    { label: "Leads", href: "/staff/leads", roles: SALES, words: "pool dashboard" },
    { label: "Enquiries", href: "/staff/enquiries", roles: [], words: "proposal quote form" },
    { label: "Lead origins", href: "/staff/leads/origins", roles: SALES, words: "source duplicates merge" },
    { label: "Visitors", href: "/staff/visitors", roles: SALES, words: "map traffic" },
    { label: "Referrals", href: "/staff/referrals", roles: ["admin", "sales", "finance"], words: "partner reward" },
    { label: "Reviews", href: "/staff/reviews", roles: ["admin", "sales", "delivery"], words: "rating" },
    { label: "Clients", href: "/admin/clients", roles: ADMIN, words: "accounts customer join merge duplicate" }] },
  { id: "projects", label: "Projects", items: [
    { label: "Projects", href: "/staff/projects", roles: [], words: "milestones booked" },
    { label: "Results reports", href: "/staff/client-reports", roles: [], words: "weekly figures client report" },
    { label: "Documents to sign", href: "/staff/to-sign", roles: [], words: "pdf signature nda contract agreement e-sign" },
    { label: "Case studies", href: "/staff/case-studies", roles: ["admin", "sales", "delivery"], words: "story approve publish" },
    { label: "Data checks", href: "/staff/data-checks", roles: [], words: "missing details" },
    { label: "Prices", href: "/admin/prices", roles: ADMIN, words: "packages add-ons" },
    { label: "Discount codes", href: "/staff/discount-codes", roles: SALES, words: "promo coupon prize price off" },
    { label: "Statement of work", href: "/admin/sow", roles: ADMIN, words: "contract sow terms" }] },
  { id: "money", label: "Money", items: [
    { label: "Money", href: "/staff/money", roles: MONEY, words: "owed received" },
    { label: "Invoices", href: "/staff/invoices", roles: MONEY, words: "bill partner company write pay link credit" },
    { label: "Payments", href: "/staff/payments", roles: MONEY, words: "invoices crypto transfers" },
    { label: "Approvals", href: "/staff/approvals", roles: MONEY, words: "refunds" },
    { label: "Accounting", href: "/staff/accounting", roles: MONEY, words: "books ledger tax gst hst profit" },
    { label: "Expenses", href: "/staff/expenses", roles: [], words: "receipt cost spent reimbursement pay back recurring" },
    { label: "Wallets", href: "/admin/wallets", roles: ADMIN, words: "coins addresses crypto" }] },
  { id: "growth", label: "Growth", items: [
    { label: "Reports", href: "/staff/reports", roles: ["admin", "sales", "finance"], words: "funnel weeks project profit cost money made" },
    { label: "KPIs", href: "/admin/kpis", roles: ADMIN, words: "targets team week" },
    { label: "Social", href: "/staff/social", roles: SALES, words: "calendar posts" },
    { label: "My page", href: "/staff/my-page", roles: SALES, words: "personal page profile photo about me publish" },
    { label: "SEO", href: "/admin/seo", roles: ADMIN, words: "google search console index" },
    { label: "Search pages", href: "/admin/seo/pages", roles: ADMIN, words: "chains seo programmatic" },
    { label: "Marketing email", href: "/admin/greetings", roles: ADMIN, words: "newsletter campaign event offer send calendar holiday greetings christmas new year eid diwali" },
    { label: "Notes", href: "/admin/notes", roles: ADMIN, words: "blog posts publish take down" },
    { label: "Lens", href: "/admin/lens", roles: ADMIN, words: "recordings heat maps clicks" },
    { label: "Results stats", href: "/admin/stats", roles: ADMIN, words: "home page numbers" }] },
  { id: "site", label: "Site", items: [
    { label: "Settings", href: "/admin/settings", roles: ADMIN, words: "configuration options" },
    { label: "Site health", href: "/admin/health", roles: ADMIN, words: "errors" },
    { label: "Self-healing", href: "/admin/self-healing", roles: ADMIN, words: "fixes" },
    { label: "Emails", href: "/admin/emails", roles: ADMIN, words: "outbox" },
    { label: "Reply channels", href: "/admin/reply-channels", roles: ADMIN, words: "response time" },
    { label: "Alert rules", href: "/admin/alerts", roles: ADMIN, words: "notifications" },
    { label: "Redirects", href: "/admin/redirects", roles: ADMIN, words: "old address moved" },
    { label: "Audit", href: "/admin/audit", roles: ADMIN, words: "log changes who" }] },
  { id: "team", label: "Team and learning", items: [
    { label: "Guide", href: "/staff/guide", roles: [], words: "help how to" },
    { label: "Academy", href: "/staff/academy", roles: [], words: "lessons quiz training" },
    { label: "Notifications", href: "/staff/notifications", roles: [], words: "my emails quiet hours" },
    { label: "Agents", href: "/staff/agents", roles: ["sales", "delivery", "finance"], words: "ai assistant ask" },
    { label: "Agents", href: "/admin/agents", roles: ADMIN, words: "ai assistant switch" },
    { label: "Bug reports", href: "/staff/bug-reports", roles: ["sales", "delivery", "finance"], words: "problem" },
    { label: "Bug reports", href: "/admin/bug-reports", roles: ADMIN, words: "problem triage" },
    { label: "Team", href: "/admin/team", roles: ADMIN, words: "people roles staff" },
    { label: "Personal pages", href: "/admin/pages", roles: ADMIN, words: "team public page take down own domain" },
    { label: "Academy setup", href: "/admin/academy", roles: ADMIN, words: "lessons paths" },
    { label: "Company documents", href: "/admin/company-documents", roles: ADMIN, words: "pdf files" },
    { label: "Investors", href: "/admin/investors", roles: ADMIN, words: "library people" },
    { label: "Investor deck", href: "/admin/deck", roles: ADMIN, words: "slides pitch" }] }
]

const may = (i: MenuItem, role: string) => !i.roles.length || i.roles.includes(role as Role)
/** The groups a role is offered; a group with nothing for the role is left out. */
export const menuFor = (role: string): MenuGroup[] => MENU.map((g) => ({ ...g, items: g.items.filter((i) => may(i, role)) })).filter((g) => g.items.length > 0)
export const pagesFor = (role: string): MenuItem[] => menuFor(role).flatMap((g) => g.items)

/** The four daily pages in the phone's bottom bar, for each role. */
const DAILY: Record<Role, string[]> = {
  admin: ["/staff", "/staff/leads", "/staff/projects", "/staff/money"],
  sales: ["/staff", "/staff/leads", "/staff/unanswered", "/staff/inbox"],
  delivery: ["/staff", "/staff/projects", "/staff/inbox", "/staff/tasks"],
  finance: ["/staff", "/staff/money", "/staff/payments", "/staff/approvals"]
}
export const dailyFor = (role: string): MenuItem[] => {
  const mine = pagesFor(role)
  return (DAILY[role as Role] ?? ["/staff"]).flatMap((h) => mine.filter((i) => i.href === h))
}

/** Pages with no line of their own light the line they belong to (an Admin's bug reports line is the triage list). */
const BELONGS: Array<[RegExp, string]> = [[/^\/staff\/proposals\//, "/staff/enquiries"], [/^\/staff\/bug-reports/, "/admin/bug-reports"]]
/** The menu line for an address: the longest one it starts with ("/staff" and "/admin" only exactly). */
export function currentHref(path: string, hrefs: string[]): string | null {
  const hit = (p: string) => hrefs.filter((h) => p === h || (h !== "/staff" && h !== "/admin" && p.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0]
  return hit(path) ?? hit(BELONGS.find(([re]) => re.test(path))?.[1] ?? "") ?? null
}
