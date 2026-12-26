// What waits for a person, first thing (REQ-028): the one list Today and Admin home draw. Pure: the pages bring what the
// door let the role read; a part that could not be read is simply missing.
export interface Need { count: number; label: string; /** the same in a few words, for a widget */ brief?: string; href: string; late?: boolean; /** how many of them are late */ behind?: number }
export interface Waiting { leads: Array<{ late: boolean }>; messages: Array<{ late: boolean }> }
export interface Desk { refunds_waiting: number; refunds_approved: number; transfers_to_match: number; open_invoices: number; overdue_invoices: number }
export interface NeedsIn {
  waiting?: Waiting | null; tasks?: Array<{ priority: number; due?: string | null }> | null; late_milestones?: number | null; /** the projects of the list Late */ late_projects?: number | null; money?: Desk | null; today: string
}
const many = (n: number, one: string, more: string) => (n === 1 ? one : more)
const lates = (n: number) => ({ late: n > 0, behind: n })
const only = (l: Array<Need | null>): Need[] => l.filter((n): n is Need => n !== null && n.count > 0)

/** For the start page: what this role does something about, the people who wait first. */
export function needsFor(role: string, d: NeedsIn): Need[] {
  const due = (d.tasks ?? []).filter((t) => t.priority === 1 || (t.due && t.due <= d.today)), m = role === "admin" || role === "finance" ? d.money : null
  const leads = d.waiting?.leads ?? [], messages = d.waiting?.messages ?? []
  return only([
    { count: messages.length, label: many(messages.length, "client message waits for an answer", "client messages wait for an answer"), brief: many(messages.length, "message to answer", "messages to answer"), href: "/staff/unanswered", ...lates(messages.filter((x) => x.late).length) },
    { count: leads.length, label: many(leads.length, "lead waits for a first reply", "leads wait for a first reply"), brief: many(leads.length, "new lead to answer", "new leads to answer"), href: "/staff/unanswered", ...lates(leads.filter((x) => x.late).length) },
    { count: due.length, label: many(due.length, "task is urgent or due", "tasks are urgent or due"), brief: many(due.length, "task due", "tasks due"), href: "/staff/tasks", ...lates(due.filter((t) => t.due && t.due < d.today).length) },
    role === "admin" ? { count: m?.refunds_waiting ?? 0, label: many(m?.refunds_waiting ?? 0, "refund to decide", "refunds to decide"), brief: many(m?.refunds_waiting ?? 0, "refund to decide", "refunds to decide"), href: "/staff/approvals" } : null,
    m ? { count: m.refunds_approved, label: many(m.refunds_approved, "approved refund to send", "approved refunds to send"), brief: many(m.refunds_approved, "refund to send", "refunds to send"), href: "/staff/approvals" } : null,
    m ? { count: m.transfers_to_match, label: many(m.transfers_to_match, "transfer matches no invoice", "transfers match no invoice"), brief: many(m.transfers_to_match, "transfer to match", "transfers to match"), href: "/staff/payments" } : null,
    m ? { count: m.overdue_invoices, label: many(m.overdue_invoices, "invoice is overdue", "invoices are overdue"), brief: many(m.overdue_invoices, "overdue invoice", "overdue invoices"), href: "/staff/payments", ...lates(m.overdue_invoices) } : null,
    role !== "finance" && d.late_projects != null ? { count: d.late_projects, label: many(d.late_projects, "project is late", "projects are late"), href: "/staff/projects?status=late", ...lates(d.late_projects) } :
    role !== "finance" ? { count: d.late_milestones ?? 0, label: many(d.late_milestones ?? 0, "milestone is past its date", "milestones are past their date"), brief: many(d.late_milestones ?? 0, "late milestone", "late milestones"), href: "/staff/projects?status=late", ...lates(d.late_milestones ?? 0) } : null
  ])
}

const NEXT: Record<string, [string, string]> = { admin: ["Admin home", "/admin"], sales: ["The open pool", "/staff/leads?tab=pool"], delivery: ["Your projects", "/staff/projects?mine=1"], finance: ["Accounting", "/staff/accounting"] }
/** Where this role goes when nothing waits. */
export const nextFor = (role: string): [string, string] => NEXT[role] ?? ["Your tasks", "/staff/tasks"]

export interface AdminIn {
  money?: Desk | null; reviews?: Record<string, number> | null; bugs?: Record<string, number> | null; drafts?: number | null
  closing?: number | null; asks?: number | null; failed_emails?: number | null; escalated?: number | null
}
/** For Admin home: what only an Admin can decide. */
export function decisionsFor(d: AdminIn): Need[] {
  const n = (count: number | null | undefined, one: string, more: string, href: string): Need => ({ count: count ?? 0, label: many(count ?? 0, one, more), href })
  return only([
    n(d.money?.refunds_waiting, "refund to decide", "refunds to decide", "/staff/approvals"),
    n(d.money?.transfers_to_match, "transfer matches no invoice", "transfers match no invoice", "/staff/payments"),
    n(d.asks, "project has a change asked for", "projects have a change asked for", "/staff/projects"),
    n(d.closing, "client asked to close their account", "clients asked to close their account", "/admin/clients"),
    n(d.escalated, "site problem needs a person", "site problems need a person", "/admin/self-healing"),
    n(d.failed_emails, "email failed to send", "emails failed to send", "/admin/emails?q=failed"),
    n(d.bugs?.new, "new bug report", "new bug reports", "/admin/bug-reports"),
    n(d.reviews?.received, "review to publish or hide", "reviews to publish or hide", "/staff/reviews"),
    n(d.drafts, "social post to approve", "social posts to approve", "/staff/social")
  ])
}

export interface SetupIn { settings: Record<string, unknown>; wallets: number | null; prices: number | null; gsc: boolean | null; chains?: number | null; seo_prices?: number | null }
/** What still stops a part of the business, with where to fill it in. */
export function setupFor(d: SetupIn): Array<{ label: string; why: string; href: string }> {
  const blank = (k: string) => k in d.settings && String(d.settings[k] ?? "").trim() === ""
  return [
    d.wallets === 0 ? { label: "Add a receiving wallet", why: "Clients cannot pay without one.", href: "/admin/wallets" } : null,
    d.prices === 0 ? { label: "Add your prices", why: "Proposals can then pick them from a list.", href: "/admin/prices" } : null,
    blank("ledger.usd_cad") ? { label: "Set the US to Canadian dollar rate", why: "US dollar payments are not booked without it.", href: "/admin/settings?section=accounting#s-ledger.usd_cad" } : null,
    blank("brand.legal_name") ? { label: "Add the legal name", why: "The footer and emails leave it out until then.", href: "/admin/settings?section=business#s-brand.legal_name" } : null,
    blank("brand.mailing_address") ? { label: "Add the mailing address", why: "Marketing email stays off until then.", href: "/admin/settings?section=business#s-brand.mailing_address" } : null,
    d.chains === 0 ? { label: "Turn on the chains you deliver on", why: "Search pages for each chain stay hidden from Google until then.", href: "/admin/seo/pages" } : null,
    d.seo_prices === 0 ? { label: "Set starting prices for the search pages", why: "A cost page is not shown in Google without your own price.", href: "/admin/seo/pages" } : null,
    d.gsc === false ? { label: "Connect Search Console", why: "It shows what people search to find us.", href: "/admin/seo" } : null
  ].filter((x) => x !== null)
}
