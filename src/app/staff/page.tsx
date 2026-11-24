import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, Notice, Table, Tile, when } from "@/features/portal/ui"
import type { AlertRow, LeadRow, Q, SiteAlert, Todo } from "@/features/portal/types"
import { door } from "@/server/staff-session"
import { settled } from "@/lib/settle"

interface Today { new_leads: number; pool: number; my_leads: number; open_enquiries: number; live_visitors: number; unanswered: LeadRow[]; todos: Todo[]; alerts: { rows: AlertRow[]; site: SiteAlert[]; unread: number } }
export default async function TodayPage({ searchParams }: { searchParams: Q }) {
  // one failed read leaves a note, not a broken page (release 46 port: per-section fallbacks)
  const r = await settled(door<Today>("staff_read", "today"), "today")
  const t: Today = r.value ?? { new_leads: 0, pool: 0, my_leads: 0, open_enquiries: 0, live_visitors: 0, unanswered: [], todos: [], alerts: { rows: [], site: [], unread: 0 } }
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Today</h1>
    {!r.ok && <p role="alert" className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-mono text-amber-100">The counts could not load just now. Reload the page in a moment; the rest of the portal works.</p>}
    <Notice q={await searchParams} />
    {t.alerts.site.map((a) => <p key={a.id} role="alert" className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-mono text-amber-100"><strong>{a.title}.</strong> {a.detail} {a.url && <Link href={a.url} className="underline">Open</Link>}</p>)}
    <div className="grid grid-cols-2 max-[22.5rem]:grid-cols-1 lg:grid-cols-5 gap-3">
      <Tile label="New leads" value={t.new_leads} href="/staff/leads?status=new" /><Tile label="Open pool" value={t.pool} href="/staff/leads?tab=pool" /><Tile label="My leads" value={t.my_leads} href="/staff/leads?tab=mine" />
      <Tile label="Open enquiries" value={t.open_enquiries} href="/staff/enquiries" /><Tile label="Visitors now" value={t.live_visitors} href="/staff/visitors" />
    </div>
    <Card title="To do">
      {t.todos.length ? <Table head={["Task", "Opened", ""]} rows={t.todos.map((d) => [
        <span key="t">{d.priority === 1 && <Badge tone="hot">urgent</Badge>} {d.url ? <Link href={d.url} className="underline text-white">{d.title}</Link> : d.title}{d.detail && <span className="block text-white/50">{d.detail}</span>}</span>, when(d.created_at),
        <div key="a" className="flex gap-2"><Do name="todo_close" back="/staff" params={{ id: d.id }}><button className={BTN_QUIET}>Done</button></Do><Do name="todo_snooze" back="/staff" params={{ id: d.id, "days:int": "1" }}><button className={BTN_QUIET}>Tomorrow</button></Do></div>])} /> : <Empty>Nothing to do right now.</Empty>}
    </Card>
    <Card title="Unanswered enquiries">
      {t.unanswered.length ? <Table head={["Project", "Intent", "Reply due", "Owner"]} rows={t.unanswered.map((l) => [<Link key="l" href={`/staff/leads/${l.id}`} className="underline text-white">{l.project_name ?? l.name ?? "Lead"}</Link>, <Badge key="i" tone={l.intent_level === "hot" ? "hot" : l.intent_level === "warm" ? "warm" : "muted"}>{l.intent_level} {l.intent_score}</Badge>, when(l.reply_due_at), l.owner_name ?? "Open pool"])} /> : <Empty>Every enquiry has a first reply.</Empty>}
    </Card>
  </>)
}
