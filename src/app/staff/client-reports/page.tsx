import Link from "next/link"
import { Badge, Card, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { longDate } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Results reports" }

export interface Desk { remind_days: number; rows: Array<{ project_id: string; number: string; project: string; status: string; lead: string | null; mine: boolean | null; last_week: string | null; last_at: string | null; reports: number; draft: boolean; due: boolean }> }
// Weekly results reports across every project under way: which are due, which have a draft waiting.
export default async function ClientReportsDesk({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<Desk>("staff_read", "client_reports"), searchParams])
  const due = r.rows.filter((x) => x.due).length
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Results reports</h1>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/70">Each live project gets one report a week from its delivery lead. {due ? `${due} ${due === 1 ? "is" : "are"} due: no report for ${r.remind_days} days.` : "None is due."}</p>
    <Card title="Projects under way">
      {r.rows.length ? <Table head={["Project", "Status", "Last report", "Lead", "Published"]} rows={r.rows.map((x) => [<Link key="o" href={`/staff/projects/${x.project_id}/reports`} className="underline">{x.number} {x.project}</Link>,
        <span key="s" className="flex flex-wrap gap-1"><Badge tone={x.status === "live" ? "ok" : "muted"}>{x.status.replace("_", " ")}</Badge>{x.due && <Badge tone="hot">report due</Badge>}{x.draft && <Badge tone="warm">draft</Badge>}{x.mine && <Badge>mine</Badge>}</span>,
        x.last_week ? `Week of ${longDate(x.last_week)}, sent ${when(x.last_at)}` : "None yet", x.lead ?? "Not assigned", x.reports])} /> : <Empty>No project is under way. Reports start when a deposit is paid.</Empty>}
    </Card>
  </>)
}
