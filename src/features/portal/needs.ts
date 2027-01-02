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
    role !== "finance" && d.late_projects != null ? { count: d.late_projects, label: many(d.late_projects, "project is late", "projects are late"), href: "/staff/projects?status=late", late: d.late_projects > 0 } :
    role !== "finance" ? { count: d.late_milestones ?? 0, label: many(d.late_milestones ?? 0, "milestone is past its date", "milestones are past their date"), brief: many(d.late_milestones ?? 0, "late milestone", "late milestones"), href: "/staff/projects?status=late", ...lates(d.late_milestones ?? 0) } : null
  ])
}

const NEXT: Record<string, [string, string]> = { admin: ["Admin home", "/admin"], sales: ["The open pool", "/staff/leads?tab=pool"], delivery: ["Your projects", "/staff/projects?mine=1"], finance: ["Accounting", "/staff/accounting"] }
/** Where this role goes when nothing waits. */
export const nextFor = (role: string): [string, string] => NEXT[role] ?? ["Your tasks", "/staff/tasks"]

/** One queue of a role as a tile of the Today head: shown at nought too, so its place never moves. */
export interface Queue { key: "message" | "lead" | "task" | "refund" | "money" | "project" | "enquiry" | "alert" | "client" | "site" | "email" | "bug" | "review" | "post"; label: string; value: number; href: string; note?: string; urgent?: boolean }
export interface QueuesIn extends NeedsIn { counts?: { pool: number; open_enquiries: number } | null; live?: { projects_live: number; unread_alerts: number } | null }
const lateNote = (n: number): Pick<Queue, "note" | "urgent"> => (n > 0 ? { note: `${n} late`, urgent: true } : {})
const parts = (...p: Array<[number, string]>): Pick<Queue, "note"> => { const t = p.filter(([n]) => n > 0).map(([n, w]) => `${n} ${w}`).join(", "); return t ? { note: t } : {} }

/** The six queues of a role, the people who wait first. A part that could not be read has no tile. */
export function queuesFor(role: string, d: QueuesIn): Queue[] {
  const desk = role === "admin" || role === "finance", m = desk ? d.money : null, w = d.waiting, c = d.counts, l = d.live
  const due = d.tasks?.filter((t) => t.priority === 1 || (t.due && t.due <= d.today))
  const all: Array<Queue | null | undefined | false> = [
    role !== "finance" && w && { key: "message", label: "Client messages", value: w.messages.length, href: "/staff/unanswered", ...lateNote(w.messages.filter((x) => x.late).length) },
    (role === "admin" || role === "sales") && w && { key: "lead", label: "Leads to answer", value: w.leads.length, href: "/staff/unanswered", ...lateNote(w.leads.filter((x) => x.late).length) },
    due && { key: "task", label: "Tasks due", value: due.length, href: "/staff/tasks", ...lateNote(due.filter((t) => t.due && t.due < d.today).length) },
    role === "sales" && c && { key: "lead", label: "Open pool", value: c.pool, href: "/staff/leads?tab=pool" },
    role === "admin" && m && { key: "refund", label: "Refunds", value: m.refunds_waiting + m.refunds_approved, href: "/staff/approvals", ...parts([m.refunds_waiting, "to decide"], [m.refunds_approved, "to send"]) },
    role === "admin" && m && { key: "money", label: "Payments", value: m.transfers_to_match + m.overdue_invoices, href: "/staff/payments", ...parts([m.transfers_to_match, "to match"], [m.overdue_invoices, "overdue"]), urgent: m.overdue_invoices > 0 },
    role === "finance" && m && { key: "refund", label: "Refunds to send", value: m.refunds_approved, href: "/staff/approvals" },
    role === "finance" && m && { key: "money", label: "Transfers to match", value: m.transfers_to_match, href: "/staff/payments" },
    role === "finance" && m && { key: "money", label: "Overdue", value: m.overdue_invoices, href: "/staff/payments", urgent: m.overdue_invoices > 0 },
    role === "finance" && m && { key: "money", label: "Invoices open", value: m.open_invoices, href: "/staff/payments" },
    role !== "finance" && d.late_projects != null && { key: "project", label: "Late projects", value: d.late_projects, href: "/staff/projects?status=late", urgent: d.late_projects > 0 },
    (role === "sales" || role === "delivery") && c && { key: "enquiry", label: "Open enquiries", value: c.open_enquiries, href: "/staff/enquiries" },
    role === "delivery" && l && { key: "project", label: "Projects live", value: l.projects_live, href: "/staff/projects?status=live" },
    (role === "delivery" || role === "finance") && l && { key: "alert", label: "Unread alerts", value: l.unread_alerts, href: "/staff/alerts" }
  ]
  return all.filter((x): x is Queue => Boolean(x))
}
/** What waits, in one sentence: the first three in full (the tiles show the rest). Empty when nothing waits. */
export function inWords(needs: Need[]): string {
  const t = needs.slice(0, 3).map((n) => `${n.count} ${n.label}`)
  return t.length ? `${t.length > 1 ? `${t.slice(0, -1).join(", ")} and ${t.at(-1)}` : t[0]}.` : ""
}
const ACTIONS: Record<string, Array<[string, string]>> = {
  admin: [["Inbox", "/staff/inbox"], ["Add a task", "/staff/tasks"], NEXT.admin!], sales: [["Open pool", "/staff/leads?tab=pool"], ["Inbox", "/staff/inbox"], ["Enquiries", "/staff/enquiries"]],
  delivery: [NEXT.delivery!, ["Inbox", "/staff/inbox"], ["Add a task", "/staff/tasks"]], finance: [["Payments", "/staff/payments"], ["Approvals", "/staff/approvals"], NEXT.finance!]
}
/** The buttons a role presses most, in the Today head. */
export const actionsFor = (role: string) => (ACTIONS[role] ?? [nextFor(role)]).map(([label, href]) => ({ label, href }))

export interface AdminIn {
  money?: Desk | null; reviews?: Record<string, number> | null; bugs?: Record<string, number> | null; drafts?: number | null
  closing?: number | null; asks?: number | null; failed_emails?: number | null; escalated?: number | null
}
type Decision = Queue & { one: string; more: string }
/** What only an Admin can decide, one line for each kind; a part that could not be read is missing. */
function decisions(d: AdminIn): Decision[] {
  const n = (key: Queue["key"], value: number | null | undefined, label: string, one: string, more: string, href: string, urgent = false): Decision | null => (value == null ? null : { key, value, label, one, more, href, urgent: urgent && value > 0 })
  return [
    n("refund", d.money?.refunds_waiting, "Refunds", "refund to decide", "refunds to decide", "/staff/approvals"),
    n("money", d.money?.transfers_to_match, "Transfers", "transfer matches no invoice", "transfers match no invoice", "/staff/payments"),
    n("project", d.asks, "Changes asked", "project has a change asked for", "projects have a change asked for", "/staff/projects"),
    n("client", d.closing, "Accounts to close", "client asked to close their account", "clients asked to close their account", "/admin/clients"),
    n("site", d.escalated, "Site problems", "site problem needs a person", "site problems need a person", "/admin/self-healing", true),
    n("email", d.failed_emails, "Failed emails", "email failed to send", "emails failed to send", "/admin/emails?q=failed", true),
    n("bug", d.bugs && (d.bugs.new ?? 0), "Bug reports", "new bug report", "new bug reports", "/admin/bug-reports"),
    n("review", d.reviews && (d.reviews.received ?? 0), "Reviews", "review to publish or hide", "reviews to publish or hide", "/staff/reviews"),
    n("post", d.drafts, "Social posts", "social post to approve", "social posts to approve", "/staff/social")
  ].filter((x) => x !== null)
}
/** For Admin home: the same kinds as tiles of its head, at nought too. */
export const decisionQueues = (d: AdminIn): Queue[] => decisions(d).map(({ one: _one, more: _more, ...q }) => q)
export const decisionsFor = (d: AdminIn): Need[] => only(decisions(d).map((x) => ({ count: x.value, label: many(x.value, x.one, x.more), href: x.href })))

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
