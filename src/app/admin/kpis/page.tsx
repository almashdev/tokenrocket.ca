import Link from "next/link"
import { Card, Notice, Table } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"
import { longDate } from "@/lib/dates"

export const metadata = { title: "KPIs" }

interface Board { week: string; prev: string; next: string | null; target_min: number; rate_target_pct: number
  people: Array<{ id: string; name: string; role: string; claimed: number; replied: number; replied_on_time: number; won: number; messages_sent: number; milestones_delivered: number }> }
// Every person's week against the targets in Settings (first reply minutes, on-time rate).
export default async function Kpis({ searchParams }: { searchParams: Promise<Awaited<Q> & { week?: string }> }) {
  const q = await searchParams
  const b = await door<Board>("admin_read", "kpis", { week: q.week && /^\d{4}-\d{2}-\d{2}$/.test(q.week) ? q.week : null })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">KPIs, week of {longDate(b.week)}</h1>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/70"><Link href={`/admin/kpis?week=${b.prev}`} className="underline">Earlier week</Link>{b.next && <> · <Link href={`/admin/kpis?week=${b.next}`} className="underline">Later week</Link></>}. A first reply is on time within {b.target_min} minutes; the target is {b.rate_target_pct}% on time. Change both in <Link href="/admin/settings?section=leads" className="underline">Settings, Leads and replies</Link>.</p>
    <Card>
      <Table head={["Person", "Role", "Leads claimed", "First replies", "On time", "Won", "Messages sent", "Milestones delivered"]} rows={b.people.map((p) => {
        const pct = p.replied ? Math.round((p.replied_on_time * 100) / p.replied) : null
        return [p.name, p.role, p.claimed, p.replied, pct === null ? "no replies" : <span key="o" className={pct < b.rate_target_pct ? "text-amber-300" : "text-emerald-300"}>{pct}% {pct < b.rate_target_pct ? "(below target)" : "(met)"}</span>, p.won, p.messages_sent, p.milestones_delivered]
      })} />
    </Card>
  </>)
}
