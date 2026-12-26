import Link from "next/link"
import { Badge, BTN_QUIET, Card, Empty, INPUT, Table, Tabs, Tile, TILE_PAIRS, when } from "@/features/portal/ui"
import { longDate } from "@/lib/dates"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Projects" }

interface Row { id: string; number: string; status: string; project_name: string; currency: string; created_at: string; client_name: string; sales_name: string | null; delivery_name: string | null
  total_cents: number; paid_cents: number; open_cents: number; overdue: boolean; next_milestone: { title: string; due_on: string | null } | null; waiting_client: number; asks: number }
const TABS: Array<[string, string]> = [["now", "Now"], ["late", "Late"], ["accepted", "Booked"], ["signed", "Signed"], ["deposit_paid", "Deposit paid"], ["live", "Live"], ["delivered", "Delivered"], ["closed", "Closed"], ["cancelled", "Cancelled"]]

// Projects now: every booked project, newest first, with what it waits for. Admin, Sales, Delivery and Finance.
export default async function Projects({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; mine?: string }> }) {
  const sp = await searchParams
  const status = TABS.some(([k]) => k === sp.status) ? sp.status! : "now"
  const r = await door<{ rows: Row[]; counts: Record<string, number> | null }>("staff_read", "projects", { status, q: (sp.q ?? "").slice(0, 60), mine: sp.mine === "1", limit: 200 })
  const c = r.counts ?? {}
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Projects</h1>
    <div className={TILE_PAIRS}>
      <Tile label="Booked, waiting for signature or deposit" value={(c.accepted ?? 0) + (c.signed ?? 0)} href="/staff/projects?status=accepted" />
      <Tile label="Live" value={(c.deposit_paid ?? 0) + (c.live ?? 0)} href="/staff/projects?status=live" />
      <Tile label="Delivered, balance to collect" value={c.delivered ?? 0} href="/staff/projects?status=delivered" />
      <Tile label="Closed" value={c.closed ?? 0} href="/staff/projects?status=closed" />
    </div>
    <Tabs label="Project status" items={TABS.map(([k, label]) => ({ label, href: `/staff/projects?${new URLSearchParams({ status: k, ...(sp.q ? { q: sp.q } : {}), ...(sp.mine === "1" ? { mine: "1" } : {}) })}`, on: k === status }))} />
    <form className="flex flex-wrap gap-2" role="search"><input type="hidden" name="status" value={status} /><label className="sr-only" htmlFor="q">Find a project</label>
      <input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="Number or project name" className={`${INPUT} max-w-xs`} />
      <label className="flex items-center gap-2 text-sm font-mono text-white/70"><input type="checkbox" role="switch" className="switch" name="mine" value="1" defaultChecked={sp.mine === "1"} />Mine</label><button data-bm="ghost" className={BTN_QUIET}>Find</button></form>
    <Card>{r.rows.length ? <Table list={{ find: false, filters: ["Lead"] }} head={["Number", "Project", "Client", "Status", "Next", "Lead", "Total", "Due", "Booked"]} rows={r.rows.map((p) => [
      <Link key="n" href={`/staff/projects/${p.id}`} className="underline text-white" data-guide="project-open">{p.number}</Link>, p.project_name, p.client_name,
      <span key="s" className="space-x-1"><Badge tone={p.status === "live" ? "ok" : p.status === "cancelled" ? "muted" : "warm"}>{p.status.replace("_", " ")}</Badge>{p.overdue && <Badge tone="hot">overdue</Badge>}{p.asks > 0 && <Badge tone="hot">change asked</Badge>}{p.waiting_client > 0 && <Badge>client to answer</Badge>}</span>,
      p.next_milestone ? `${p.next_milestone.title}${p.next_milestone.due_on ? `, ${longDate(p.next_milestone.due_on)}` : ""}` : "", p.delivery_name ?? p.sales_name ?? "", money(p.total_cents, p.currency), p.open_cents > 0 ? money(p.open_cents, p.currency) : "", when(p.created_at)])} />
      : <Empty>{status === "late" ? "No milestone is past its date." : sp.q ? "No project matches. Try fewer letters, or another tab." : "No projects here. A project appears the moment a client accepts a proposal."}</Empty>}</Card>
  </>)
}
