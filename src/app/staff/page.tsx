import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, Failed, Hero, Notice, Row, TILE_GRID, Tile, when } from "@/features/portal/ui"
import { actionsFor, inWords, needsFor, queuesFor, type Desk } from "@/features/portal/needs"
import type { Q, SiteAlert, Todo } from "@/features/portal/types"
import { waitWords } from "@/features/portal/wait"
import { longDate, shortDate, torontoToday } from "@/lib/dates"
import { door, requireStaff } from "@/server/staff-session"
import { settled } from "@/lib/settle"

export const metadata = { title: "Today | TokenRocket" }

interface Today { new_leads: number; pool: number; my_leads: number; open_enquiries: number; live_visitors: number; alerts: { site: SiteAlert[] } }
interface Wait { kind: string; id: string; title: string; who: string | null; waiting_since: string; waiting_min: number; owner: string | null; late: boolean; url: string }
interface Live { projects_live: number; milestones_late: number; urgent_todos: number; unread_alerts: number; proposals_out: number | null }

// The start page: what waits for this role first, then the numbers. Every part is read by itself, so one failed read
// leaves a note and never a broken page.
export default async function TodayPage({ searchParams }: { searchParams: Q }) {
  const me = await requireStaff(), role = me.role, desk = role === "admin" || role === "finance"
  const [t, wait, todos, live, money, behind, who] = await Promise.all([settled(door<Today>("staff_read", "today"), "today"), settled(door<{ leads: Wait[]; messages: Wait[] }>("staff_read", "unanswered"), "unanswered"),
    settled(door<{ rows: Todo[] }>("staff_read", "todos", { limit: 200 }), "tasks"), settled(door<Live>("staff_read", "live"), "live"), desk ? settled(door<Desk>("staff_read", "money"), "money") : null,
    role === "finance" ? null : settled(door<{ rows: unknown[] }>("staff_read", "projects", { status: "late", limit: 200 }), "late projects"), settled(door<{ name: string }>("staff_read", "whoami"), "name")])
  const today = torontoToday(), tasks = todos.value?.rows ?? []
  const facts = { today, waiting: wait.value, tasks: todos.value?.rows, late_projects: behind?.value?.rows.length, money: money?.value }, needs = needsFor(role, facts), queues = queuesFor(role, { ...facts, counts: t.value, live: live.value })
  const failed = [t, wait, todos, live, money, behind].some((x) => x && !x.ok)
  const waiting = wait.value ? [...wait.value.leads, ...wait.value.messages].sort((a, b) => Date.parse(a.waiting_since) - Date.parse(b.waiting_since)) : []
  const late = (d: Todo) => Boolean(d.due && d.due < today), soon = [...tasks].sort((a, b) => a.priority - b.priority || (a.due ?? "9").localeCompare(b.due ?? "9")).slice(0, 10)
  const n = t.value, l = live.value, m = money?.value, sells = role === "admin" || role === "sales"
  // a number that is a tile of the head already is not said twice
  const numbers: Array<[string, number, string, boolean?]> = [
    ...(n && sells ? [["New leads", n.new_leads, "/staff/leads?tab=all&status=new"], ["Open pool", n.pool, "/staff/leads?tab=pool"], ["My leads", n.my_leads, "/staff/leads?tab=mine"], ["Visitors now", n.live_visitors, "/staff/visitors"]] as Array<[string, number, string]> : []),
    ...(n && role !== "finance" ? [["Open enquiries", n.open_enquiries, "/staff/enquiries"] as [string, number, string]] : []),
    ...(l && l.proposals_out !== null ? [["Proposals out", l.proposals_out, "/staff/enquiries?status=proposal"] as [string, number, string]] : []),
    ...(m ? [["Invoices open", m.open_invoices, "/staff/payments"], ["Overdue", m.overdue_invoices, "/staff/payments", true]] as Array<[string, number, string, boolean?]> : []),
    ...(l ? [["Projects live", l.projects_live, "/staff/projects?status=live"], ["Unread alerts", l.unread_alerts, "/staff/alerts"]] as Array<[string, number, string]> : [])]
  const rest = numbers.filter(([label]) => !queues.some((q) => q.label === label)), first = who.value?.name.split(/\s+/)[0]
  return (<>
    <Hero eyebrow={`${longDate(today)}${first ? ` · Hello ${first}` : ""}`} title="Today" lead={inWords(needs) || (failed ? "Part of this page could not be read. Open your lists to see what waits." : "Nothing waits for you. Pick a next step below.")} actions={actionsFor(role)} tiles={queues} />
    {failed && <Failed>Some of this page could not load just now. Reload it in a moment; the rest of the portal works.</Failed>}
    <Notice q={await searchParams} />
    {n?.alerts.site.map((a) => <Failed key={a.id}><strong>{a.title}.</strong> {a.detail} {a.url && <Link href={a.url} className="underline">Open</Link>}</Failed>)}
    {waiting.length > 0 && <Card title="Waiting for an answer" action={waiting.length > 5 ? <Link href="/staff/unanswered" className="underline">See all {waiting.length}</Link> : null}>
      <ul className="today-rows">{waiting.slice(0, 5).map((x) => <Row key={`${x.kind}${x.id}`} title={x.title} href={x.url}>
        <span className="row-more"><Badge tone={x.late ? "hot" : "muted"}>waits {waitWords(x.waiting_min)}</Badge><Badge>{x.kind === "lead" ? "Lead" : "Message"}</Badge><span>{[x.who, x.owner ?? "Open pool"].filter(Boolean).join(" · ")}</span></span></Row>)}</ul></Card>}
    <Card title="To do" action={<Link href="/staff/tasks" className="underline">{tasks.length > 10 ? `See all ${tasks.length}` : "Add a task"}</Link>}>
      {soon.length ? <ul className="today-rows">{soon.map((d) => <Row key={d.id} title={d.title} href={d.url} acts={<><Do name="todo_close" back="/staff" params={{ id: d.id }}><button data-bm="ghost" className={BTN_QUIET}>Done</button></Do><Do name="todo_snooze" back="/staff" params={{ id: d.id, "days:int": "1" }}><button data-bm="ghost" className={BTN_QUIET}>Tomorrow</button></Do></>}>
        {d.detail && <span className="block text-sm text-white/75 break-words">{d.detail}</span>}
        <span className="row-more">{d.priority === 1 && <Badge tone="hot">urgent</Badge>}{late(d) && <Badge tone="hot">late</Badge>}<span>{d.due ? `Due ${shortDate(d.due)} · ` : ""}Opened {when(d.created_at)}</span></span></Row>)}</ul> : <Empty>No open tasks.</Empty>}
    </Card>
    <section aria-label="Numbers" className={TILE_GRID}>{rest.map(([label, value, href, hot]) => <Tile key={label} label={label} value={value} href={href} late={hot} />)}</section>
  </>)
}
