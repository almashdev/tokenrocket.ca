import Link from "next/link"
import { Badge, Card, Empty, Notice, Table, TILE_GRID, Tile, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Live now" }

interface Live { visitors: Array<{ sid: string; country: string | null; device: string | null; path: string | null; pages: number; level: string | null; since: string; last_at: string }>
  leads_today: number | null; unanswered: number | null; proposals_out: number | null; projects_live: number; milestones_late: number; invoices_overdue: number | null; urgent_todos: number; unread_alerts: number }
// What is happening this minute. The page updates itself through the portal's live topics.
export default async function LiveNow({ searchParams }: { searchParams: Q }) {
  const r = await door<Live>("staff_read", "live")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Live now</h1>
    <Notice q={await searchParams} />
    <div className={TILE_GRID}>
      {r.leads_today !== null && <Tile label="Leads in 24 hours" value={r.leads_today} href="/staff/leads?tab=all" />}
      {r.unanswered !== null && <Tile label="Unanswered leads" value={r.unanswered} href="/staff/unanswered" />}
      {r.proposals_out !== null && <Tile label="Proposals out" value={r.proposals_out} href="/staff/enquiries" />}
      <Tile label="Projects live" value={r.projects_live} href="/staff/projects" /><Tile label="Late milestones" late value={r.milestones_late} href="/staff/projects" />
      {r.invoices_overdue !== null && <Tile label="Overdue invoices" late value={r.invoices_overdue} href="/staff/money" />}
      <Tile label="Urgent tasks" value={r.urgent_todos} href="/staff/tasks" /><Tile label="Unread alerts" value={r.unread_alerts} href="/staff/alerts" />
    </div>
    {(r.leads_today !== null) && <Card title={`Visitors on the site (${r.visitors.length})`}>
      {r.visitors.length ? <Table head={["Page", "Country", "Device", "Pages", "Interest", "Here since", "Last seen"]} rows={r.visitors.map((v) => [v.path ?? "", v.country ?? "", v.device ?? "", v.pages, <Badge key="l" tone={v.level === "hot" ? "hot" : v.level === "warm" ? "warm" : "muted"}>{v.level ?? "cold"}</Badge>, when(v.since), when(v.last_at)])} /> : <Empty>Nobody is on the site this minute. <Link href="/staff/visitors" className="underline">See visitor history</Link>.</Empty>}
    </Card>}
  </>)
}
