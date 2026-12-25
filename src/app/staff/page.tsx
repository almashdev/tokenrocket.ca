import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, Failed, Needs, Notice, Table, TILE_GRID, Tile, when } from "@/features/portal/ui"
import { needsFor, type Desk } from "@/features/portal/needs"
import type { Q, SiteAlert, Todo } from "@/features/portal/types"
import { waitWords } from "@/features/portal/wait"
import { torontoToday } from "@/lib/dates"
import { door, requireStaff } from "@/server/staff-session"
import { settled } from "@/lib/settle"

export const metadata = { title: "Today | TokenRocket" }

interface Today { new_leads: number; pool: number; my_leads: number; open_enquiries: number; live_visitors: number; alerts: { site: SiteAlert[] } }
interface Wait { kind: string; id: string; title: string; who: string | null; waiting_since: string; waiting_min: number; owner: string | null; late: boolean; url: string }
interface Live { projects_live: number; milestones_late: number; urgent_todos: number; unread_alerts: number; proposals_out: number | null }
const NEXT: Record<string, [string, string]> = { admin: ["Admin home", "/admin"], sales: ["the open pool", "/staff/leads?tab=pool"], delivery: ["your projects", "/staff/projects?mine=1"], finance: ["Accounting", "/staff/accounting"] }

// The start page: what waits for this role first, then the numbers. Every part is read by itself, so one failed read
// leaves a note and never a broken page.
export default async function TodayPage({ searchParams }: { searchParams: Q }) {
  const me = await requireStaff(), role = me.role, desk = role === "admin" || role === "finance"
  const [t, wait, todos, live, money] = await Promise.all([settled(door<Today>("staff_read", "today"), "today"), settled(door<{ leads: Wait[]; messages: Wait[] }>("staff_read", "unanswered"), "unanswered"),
    settled(door<{ rows: Todo[] }>("staff_read", "todos", { limit: 200 }), "tasks"), settled(door<Live>("staff_read", "live"), "live"), desk ? settled(door<Desk>("staff_read", "money"), "money") : null])
  const today = torontoToday(), tasks = todos.value?.rows ?? []
  const needs = needsFor(role, { today, waiting: wait.value, tasks, late_milestones: live.value?.milestones_late, money: money?.value })
  const failed = [t, wait, todos, live, money].some((x) => x && !x.ok)
  const waiting = wait.value ? [...wait.value.leads, ...wait.value.messages].sort((a, b) => Date.parse(a.waiting_since) - Date.parse(b.waiting_since)) : []
  const late = (d: Todo) => Boolean(d.due && d.due < today), soon = [...tasks].sort((a, b) => a.priority - b.priority || (a.due ?? "9").localeCompare(b.due ?? "9")).slice(0, 10)
  const [nextLabel, nextHref] = NEXT[role] ?? ["your tasks", "/staff/tasks"], n = t.value, l = live.value, m = money?.value
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Today</h1>
    {failed && <Failed>Some of this page could not load just now. Reload it in a moment; the rest of the portal works.</Failed>}
    <Notice q={await searchParams} />
    {n?.alerts.site.map((a) => <Failed key={a.id}><strong>{a.title}.</strong> {a.detail} {a.url && <Link href={a.url} className="underline">Open</Link>}</Failed>)}
    <Card title="Needs you now"><Needs rows={needs} none={<>Nothing waits for you. A good next step: <Link href={nextHref} className="underline text-white">{nextLabel}</Link>.</>} /></Card>
    {waiting.length > 0 && <Card title="Waiting for an answer" action={waiting.length > 5 ? <Link href="/staff/unanswered" className="text-sm font-mono underline text-white/80">See all {waiting.length}</Link> : null}>
      <Table head={["Waiting", "What", "Who", "Owner"]} rows={waiting.slice(0, 5).map((x) => [<Badge key="w" tone={x.late ? "hot" : "muted"}>{waitWords(x.waiting_min)}</Badge>,
        <span key="t"><Badge>{x.kind === "lead" ? "Lead" : "Message"}</Badge> <Link href={x.url} className="underline text-white">{x.title}</Link></span>, x.who ?? "", x.owner ?? "Open pool"])} /></Card>}
    <Card title="To do" action={<Link href="/staff/tasks" className="text-sm font-mono underline text-white/80">{tasks.length > 10 ? `See all ${tasks.length}` : "Add a task"}</Link>}>
      {soon.length ? <Table head={["Task", "Due", "Opened", ""]} rows={soon.map((d) => [
        <span key="t">{d.priority === 1 && <Badge tone="hot">urgent</Badge>} {d.url ? <Link href={d.url} className="underline text-white">{d.title}</Link> : d.title}{d.detail && <span className="block text-white/60">{d.detail}</span>}</span>,
        d.due ? <span key="u">{d.due} {late(d) && <Badge tone="hot">late</Badge>}</span> : "", when(d.created_at),
        <div key="a" className="flex gap-2"><Do name="todo_close" back="/staff" params={{ id: d.id }}><button data-bm="ghost" className={BTN_QUIET}>Done</button></Do><Do name="todo_snooze" back="/staff" params={{ id: d.id, "days:int": "1" }}><button data-bm="ghost" className={BTN_QUIET}>Tomorrow</button></Do></div>])} /> : <Empty>No open tasks.</Empty>}
    </Card>
    <section aria-label="Numbers" className={TILE_GRID}>
      {n && (role === "admin" || role === "sales") && <><Tile label="New leads" value={n.new_leads} href="/staff/leads?tab=all&status=new" /><Tile label="Open pool" value={n.pool} href="/staff/leads?tab=pool" /><Tile label="My leads" value={n.my_leads} href="/staff/leads?tab=mine" /><Tile label="Visitors now" value={n.live_visitors} href="/staff/visitors" /></>}
      {n && role !== "finance" && <Tile label="Open enquiries" value={n.open_enquiries} href="/staff/enquiries" />}
      {l && l.proposals_out !== null && <Tile label="Proposals out" value={l.proposals_out} href="/staff/enquiries?status=proposal" />}
      {m && <><Tile label="Invoices open" value={m.open_invoices} href="/staff/payments" /><Tile label="Overdue" value={m.overdue_invoices} href="/staff/payments" /></>}
      {l && <><Tile label="Projects live" value={l.projects_live} href="/staff/projects?status=live" /><Tile label="Unread alerts" value={l.unread_alerts} href="/staff/alerts" /></>}
    </section>
  </>)
}
