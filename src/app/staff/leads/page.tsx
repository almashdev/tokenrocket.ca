import Link from "next/link"
import { Badge, BTN, Card, Do, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { LeadRow, Q } from "@/features/portal/types"
import { door, requireStaff } from "@/server/staff-session"
import { LeadDashboard } from "@almash/kit/lead-dashboard/view"
import { rangeOf, type LeadDashboardData } from "@almash/kit/lead-dashboard"
import "@almash/kit/lead-dashboard/lead-dashboard.css"

const TABS: Array<[string, string]> = [["pool", "Open pool"], ["mine", "My leads"], ["all", "All leads"], ["dashboard", "Dashboard"]]
export default async function Leads({ searchParams }: { searchParams: Promise<Awaited<Q> & { range?: string }> }) {
  const q = await searchParams
  const mayDash = (await requireStaff()).role !== "delivery"
  const tab = q.tab === "mine" || q.tab === "all" || (mayDash && q.tab === "dashboard") ? q.tab : q.status ? "all" : "pool"
  const r = await door<{ rows: LeadRow[]; pool: number }>("staff_read", "leads", { pool: tab === "pool", mine: tab === "mine", ...(q.status && /^[a-z]+$/.test(q.status) ? { status: q.status } : {}), limit: 100 })
  const stats = tab === "dashboard" ? await door<LeadDashboardData>("staff_read", "lead_dashboard", { range: rangeOf(q.range) }) : null
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Leads</h1>
    <Notice q={q} />
    <nav aria-label="Lead lists" className="flex flex-wrap gap-2">{TABS.filter(([id]) => mayDash || id !== "dashboard").map(([id, label]) => <Link key={id} href={`/staff/leads?tab=${id}`} aria-current={tab === id ? "page" : undefined} className={`px-4 py-2 rounded-full text-sm font-sans font-semibold border ${tab === id ? "bg-red-600 border-red-600 text-white" : "border-white/15 text-white/70 hover:text-white"}`}>{label}{id === "pool" ? ` (${r.pool})` : ""}</Link>)}</nav>
    {stats ? <LeadDashboard d={stats} base="/staff/leads?tab=dashboard" currency="USD" words={{ request: "Proposals", win: "Projects", money: "Paid (USD)" }} /> : <Card>
      {r.rows.length ? <Table head={["Project", "Contact", "Stage", "Budget", "Intent", "Status", "Received", "Owner"]} rows={r.rows.map((l) => [
        <Link key="p" href={`/staff/leads/${l.id}`} className="underline text-white">{l.project_name ?? (l.source === "missed_call" ? "Missed call" : "Lead")}</Link>, <span key="c">{l.name}<span className="block text-white/50">{l.email ?? l.phone}</span></span>, l.stage, l.budget_band,
        <Badge key="i" tone={l.intent_level === "hot" ? "hot" : l.intent_level === "warm" ? "warm" : "muted"}>{l.intent_level} {l.intent_score}</Badge>, <Badge key="s" tone={l.status === "won" ? "ok" : "muted"}>{l.status}</Badge>, when(l.created_at),
        l.owner_id ? (l.mine ? "You" : l.owner_name) : <Do key="o" name="lead_claim" back={`/staff/leads/${l.id}`} params={{ id: l.id }}><button data-bm="primary" className={BTN}>Claim</button></Do>])} /> : <Empty>{tab === "pool" ? "The pool is empty. New enquiries land here first." : "No leads in this list yet."}</Empty>}
    </Card>}
  </>)
}
