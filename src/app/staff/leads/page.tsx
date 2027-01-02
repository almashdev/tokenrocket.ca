import Link from "next/link"
import { Badge, BTN, Card, Do, Empty, Notice, Table, Tabs, when } from "@/features/portal/ui"
import type { LeadRow, Q } from "@/features/portal/types"
import { canClaim, hottestFirst } from "@/features/portal/lead-claim"
import type { Quiet } from "@/server/mobile-views/staff-views"
import { door, requireStaff } from "@/server/staff-session"
import { LeadDashboard } from "@almash/kit/lead-dashboard/view"
import { rangeOf, type LeadDashboardData } from "@almash/kit/lead-dashboard"
import "@almash/kit/lead-dashboard/lead-dashboard.css"

export const metadata = { title: "Leads" }

const TABS: Array<[string, string]> = [["pool", "Open pool"], ["mine", "My leads"], ["all", "All leads"], ["quiet", "Gone quiet"], ["dashboard", "Dashboard"]]
export default async function Leads({ searchParams }: { searchParams: Promise<Awaited<Q> & { range?: string }> }) {
  const q = await searchParams
  const { role } = await requireStaff(), mayDash = role !== "delivery", mayWrite = role === "admin" || role === "sales"
  const tab = q.tab === "mine" || q.tab === "all" || (mayDash && q.tab === "dashboard") || (mayWrite && q.tab === "quiet") ? q.tab : q.status ? "all" : "pool"
  const r = await door<{ rows: LeadRow[]; pool: number }>("staff_read", "leads", { pool: tab === "pool", mine: tab === "mine", ...(q.status && /^[a-z]+$/.test(q.status) ? { status: q.status } : {}), limit: 200 })
  const stats = tab === "dashboard" ? await door<LeadDashboardData>("staff_read", "lead_dashboard", { range: rangeOf(q.range) }) : null
  const quiet = tab === "quiet" ? await door<Quiet>("staff_read", "leads_quiet", {}) : null
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Leads</h1>
    <Notice q={q} />
    <Tabs label="Lead lists" items={TABS.filter(([id]) => (mayDash || id !== "dashboard") && (mayWrite || id !== "quiet")).map(([id, label]) => ({ label: id === "pool" ? `${label} (${r.pool})` : label, href: `/staff/leads?tab=${id}`, on: tab === id }))} />
    {q.status && tab === "all" && <p className="text-sm font-mono text-white/70">Only leads with the status {q.status}. <Link href="/staff/leads?tab=all" className="underline text-white">Show all leads</Link></p>}
    {stats ? <LeadDashboard d={stats} base="/staff/leads?tab=dashboard" currency="USD" words={{ request: "Proposals", win: "Projects", money: "Paid (USD)" }} /> : quiet ? <Card title="We wrote, and they did not answer">
      {quiet.rows.length > 0 && <p className="text-sm font-mono text-white/70">Answers by email are in the desk mailbox, not here. Look there first, then switch on who to write to.</p>}
      {quiet.rows.length ? <Do name="leads_follow_up" back="/staff/leads?tab=quiet" className="space-y-3">
        <ul className="space-y-1">{quiet.rows.map((l) => <li key={l.id} className="flex items-center gap-3 min-h-11 text-sm font-mono text-white/80"><input type="checkbox" role="switch" className="switch" name="p.ids" value={l.id} aria-label={`Write to ${l.project_name ?? l.name ?? l.email}`} />
          <span><Link href={`/staff/leads/${l.id}`} className="underline text-white">{l.project_name ?? l.name ?? "Lead"}</Link><span className="block text-white/50">{[l.email, `last email ${when(l.last_contact_at)}`, l.owner].filter(Boolean).join(", ")}</span></span></li>)}</ul>
        <button data-bm="primary" className={BTN}>Send: are you still planning it?</button></Do> : <Empty>{`No lead has been quiet for ${quiet.days} days or more.`}</Empty>}
    </Card> : <Card>
      {r.rows.length ? <Table list={{ filters: ["Stage", "Status", "Owner"] }} head={["Project", "Contact", "Stage", "Budget", "Intent", "Status", "Received", "Owner"]} rows={hottestFirst(r.rows).map((l) => [
        <Link key="p" href={`/staff/leads/${l.id}`} className="underline text-white">{l.project_name ?? (l.source === "missed_call" ? "Missed call" : l.source === "unfinished_form" ? "Unfinished form" : "Lead")}</Link>, <span key="c">{l.name}<span className="block text-white/50">{l.email ?? l.phone}</span></span>, l.stage, l.budget_band,
        <Badge key="i" tone={l.intent_level === "hot" ? "hot" : l.intent_level === "warm" ? "warm" : "muted"}>{l.intent_level} {l.intent_score}</Badge>, <Badge key="s" tone={l.status === "won" ? "ok" : "muted"}>{l.status}</Badge>, when(l.created_at),
        l.owner_id ? (l.mine ? "You" : l.owner_name) : !canClaim(role, l.status) ? "Closed" : <Do key="o" name="lead_claim" back={`/staff/leads/${l.id}`} params={{ id: l.id }}><button data-bm="primary" className={BTN}>Claim</button></Do>])} /> : <Empty>{tab === "pool" ? "The pool is empty. New enquiries land here first." : tab === "mine" ? "You hold no leads. Claim one from the open pool." : "No leads in this list yet."}</Empty>}
    </Card>}
  </>)
}
