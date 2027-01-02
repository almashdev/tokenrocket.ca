import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, Tabs, when } from "@/features/portal/ui"
import type { LeadRow, Q, Waves } from "@/features/portal/types"
import { canClaim, offerLine, sells } from "@/features/portal/lead-claim"
import type { Quiet } from "@/server/mobile-views/staff-views"
import { longDate, torontoToday } from "@/lib/dates"
import { door, requireStaff } from "@/server/staff-session"
import { LeadDashboard } from "@almash/kit/lead-dashboard/view"
import { rangeOf, type LeadDashboardData } from "@almash/kit/lead-dashboard"
import "@almash/kit/lead-dashboard/lead-dashboard.css"
import { MailAside } from "@almash/kit/mail-in/MailAside"
import type { MailRow } from "@almash/kit/mail-in/MailList"
import { mailCustomer } from "@/server/actions/mail-aside"

export const metadata = { title: "Leads" }

const TABS: Array<[string, string]> = [["pool", "Open pool"], ["mine", "My leads"], ["all", "All leads"], ["quiet", "Gone quiet"], ["aside", "Set aside"], ["dashboard", "Dashboard"]]
export default async function Leads({ searchParams }: { searchParams: Promise<Awaited<Q> & { range?: string; before?: string }> }) {
  const q = await searchParams
  const { role } = await requireStaff(), mayDash = role !== "delivery", mayWrite = sells(role)
  const tab = q.tab === "mine" || q.tab === "all" || (mayDash && q.tab === "dashboard") || (mayWrite && (q.tab === "quiet" || q.tab === "aside")) ? q.tab : q.status ? "all" : "pool"
  const r = await door<{ rows: LeadRow[]; pool: number; waves?: Waves | null }>("staff_read", "leads", { pool: tab === "pool", mine: tab === "mine", ...(q.status && /^[a-z]+$/.test(q.status) ? { status: q.status } : {}), limit: 200 })
  const stats = tab === "dashboard" ? await door<LeadDashboardData>("staff_read", "lead_dashboard", { range: rangeOf(q.range) }) : null
  const quiet = tab === "quiet" ? await door<Quiet>("staff_read", "leads_quiet", {}) : null
  const before = q.before && !Number.isNaN(Date.parse(q.before)) ? q.before : undefined
  const aside = tab === "aside" ? (await door<{ rows: MailRow[] }>("staff_read", "mail_aside", { before })).rows : null
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Leads</h1>
    <Notice q={q} />
    <Tabs label="Lead lists" items={TABS.filter(([id]) => (mayDash || id !== "dashboard") && (mayWrite || (id !== "quiet" && id !== "aside"))).map(([id, label]) => ({ label: id === "pool" ? `${label} (${r.pool})` : label, href: `/staff/leads?tab=${id}`, on: tab === id }))} />
    {q.status && tab === "all" && <p className="text-sm font-mono text-white/70">Only leads with the status {q.status}. <Link href="/staff/leads?tab=all" className="underline text-white">Show all leads</Link></p>}
    {stats ? <LeadDashboard d={stats} base="/staff/leads?tab=dashboard" currency="USD" words={{ request: "Proposals", win: "Projects", money: "Paid (USD)" }} /> : aside ? <Card title="Emails that need no answer">
      <MailAside rows={aside} time={when} customer={mailCustomer} older={aside.length === 50 ? `/staff/leads?tab=aside&before=${encodeURIComponent(aside[49]!.at)}` : undefined}
        look={{ list: "space-y-3 text-sm font-mono [&_summary]:min-h-11 [&_summary]:content-center [&_summary]:cursor-pointer [&_summary]:underline", row: "space-y-1 border-t border-white/10 pt-3 first:border-0 first:pt-0", title: "font-semibold text-white", note: "text-white/60", warn: "text-xs text-amber-200", body: "text-white/80 pb-2", main: BTN, empty: "text-sm font-mono text-white/70" }} />
    </Card> : quiet ? <Card title="We wrote, and they did not answer">
      {quiet.rows.length > 0 && <p className="text-sm font-mono text-white/70">Look for their answer in the <Link href="/staff/inbox" className="underline text-white">inbox</Link> and in the desk mailbox first, then switch on who to write to.</p>}
      {quiet.rows.length ? <Do name="leads_follow_up" back="/staff/leads?tab=quiet" className="space-y-3">
        <ul className="space-y-1">{quiet.rows.map((l) => <li key={l.id} className="flex items-center gap-3 min-h-11 text-sm font-mono text-white/80"><input type="checkbox" role="switch" className="switch" name="p.ids" value={l.id} aria-label={`Write to ${l.project_name ?? l.name ?? l.email}`} />
          <span><Link href={`/staff/leads/${l.id}`} className="underline text-white">{l.project_name ?? l.name ?? "Lead"}</Link><span className="block text-white/65">{[l.email, `last email ${when(l.last_contact_at)}`, l.owner].filter(Boolean).join(", ")}</span></span></li>)}</ul>
        <button data-bm="primary" className={BTN}>Send: are you still planning it?</button></Do> : <Empty>{`No lead has been quiet for ${quiet.days} days or more.`}</Empty>}
    </Card> : <Card>
      {r.rows.length ? <Table list={{ filters: ["Stage", "Status", "Owner"] }} head={["Project", "Contact", "Stage", "Budget", "Intent", "Status", "Received", "Owner"]} rows={r.rows.map((l) => [
        <Link key="p" href={`/staff/leads/${l.id}`} className="underline text-white">{l.project_name ?? (l.source === "missed_call" ? "Missed call" : l.source === "unfinished_form" ? "Unfinished form" : "Lead")}</Link>, <span key="c">{l.name}<span className="block text-white/65">{l.email ?? l.phone}</span></span>, l.stage, l.budget_band,
        <span key="i"><Badge tone={l.intent_level === "hot" ? "hot" : l.intent_level === "warm" ? "warm" : "muted"}>{l.intent_level} {l.intent_score}</Badge>{l.why && <span className="block text-white/60">{l.why}</span>}</span>, <Badge key="s" tone={l.status === "won" ? "ok" : "muted"}>{l.status}</Badge>, when(l.created_at),
        l.owner_id ? (l.mine ? "You" : l.owner_name) : !canClaim(role, l.status) ? (mayWrite ? "Closed" : "Nobody yet") : <Do key="o" name="lead_claim" back={`/staff/leads/${l.id}`} params={{ id: l.id }}><button data-bm="primary" className={BTN}>Claim</button>{l.offer && <span className="block pt-1 text-white/70">{offerLine(l.offer, when)}</span>}</Do>])} /> : <Empty>{tab === "pool" ? "The pool is empty. New enquiries land here first." : tab === "mine" ? "You hold no leads. Claim one from the open pool." : "No leads in this list yet."}</Empty>}
    </Card>}
    {r.waves && tab === "pool" && <Card title="Who new leads are offered to">
      <p className="text-sm font-mono text-white/70">A new lead goes to one person in Sales first, for {r.waves.minutes} minutes, then to the next. Nobody gets one while they are away or in their quiet hours.</p>
      {r.waves.people.map((p) => <Do key={p.id} name="lead_away" back="/staff/leads?tab=pool" params={{ staff_id: p.id }} className="flex flex-wrap items-end gap-2 border-t border-white/10 pt-3 text-sm font-mono text-white/80">
        <span className="basis-full sm:basis-64 self-center">{p.me ? "You" : p.name}{p.away_until ? `, away until the end of ${longDate(p.away_until)}` : ", here"}</span>
        {p.away_until ? <button data-bm="ghost" aria-label={`${p.name} is back`} className={BTN_QUIET}>Back again</button>
          : <><label className="text-white/70">Last day away<input type="date" name="p.last_day" required min={torontoToday()} aria-label={`Last day away for ${p.name}`} className={INPUT} /></label><button data-bm="ghost" aria-label={`${p.name} is away`} className={BTN_QUIET}>Away</button></>}</Do>)}
    </Card>}
  </>)
}
