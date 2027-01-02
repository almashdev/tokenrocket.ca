import Link from "next/link"
import { Bell, FileSignature, FolderKanban, Inbox, Receipt, TimerOff, UserRound, Users, Eye, MessagesSquare } from "lucide-react"
import { TodayHero, type TodayAction, type TodayTile } from "@almash/kit/ui/today"
import "@almash/kit/ui/today.css"
import { Badge, BTN_QUIET, Card, Do, Empty, Failed, Needs, Notice, when } from "@/features/portal/ui"
import { needsFor, nextFor, type Desk } from "@/features/portal/needs"
import type { Q, SiteAlert, Todo } from "@/features/portal/types"
import { waitWords } from "@/features/portal/wait"
import { longDate, torontoToday } from "@/lib/dates"
import { door, requireStaff } from "@/server/staff-session"
import { settled } from "@/lib/settle"

export const metadata = { title: "Today | TokenRocket" }

interface Today { new_leads: number; pool: number; my_leads: number; open_enquiries: number; live_visitors: number; alerts: { site: SiteAlert[] } }
interface Wait { kind: string; id: string; title: string; who: string | null; waiting_since: string; waiting_min: number; owner: string | null; late: boolean; url: string }
interface Live { projects_live: number; milestones_late: number; urgent_todos: number; unread_alerts: number; proposals_out: number | null }

// the buttons used most, of the pages each role has in its menu
const ACTIONS: Record<string, TodayAction[]> = {
  admin: [{ label: "Unanswered", href: "/staff/unanswered" }, { label: "Tasks", href: "/staff/tasks" }, { label: "Admin home", href: "/admin" }],
  sales: [{ label: "Open pool", href: "/staff/leads?tab=pool" }, { label: "Unanswered", href: "/staff/unanswered" }, { label: "Tasks", href: "/staff/tasks" }],
  delivery: [{ label: "Your projects", href: "/staff/projects?mine=1" }, { label: "Messages", href: "/staff/messages" }, { label: "Tasks", href: "/staff/tasks" }],
  finance: [{ label: "Payments", href: "/staff/payments" }, { label: "Accounting", href: "/staff/accounting" }, { label: "Tasks", href: "/staff/tasks" }]
}

// The start page: what waits for this role first, then the numbers. Every part is read by itself, so one failed read
// leaves a note and never a broken page.
export default async function TodayPage({ searchParams }: { searchParams: Q }) {
  const me = await requireStaff(), role = me.role, desk = role === "admin" || role === "finance"
  const [t, wait, todos, live, money, behind] = await Promise.all([settled(door<Today>("staff_read", "today"), "today"), settled(door<{ leads: Wait[]; messages: Wait[] }>("staff_read", "unanswered"), "unanswered"),
    settled(door<{ rows: Todo[] }>("staff_read", "todos", { limit: 200 }), "tasks"), settled(door<Live>("staff_read", "live"), "live"), desk ? settled(door<Desk>("staff_read", "money"), "money") : null,
    role === "finance" ? null : settled(door<{ rows: unknown[] }>("staff_read", "projects", { status: "late", limit: 200 }), "late projects")])
  const today = torontoToday(), tasks = todos.value?.rows ?? []
  const needs = needsFor(role, { today, waiting: wait.value, tasks, late_projects: behind?.value?.rows.length, money: money?.value })
  const failed = [t, wait, todos, live, money, behind].some((x) => x && !x.ok)
  const waiting = wait.value ? [...wait.value.leads, ...wait.value.messages].sort((a, b) => Date.parse(a.waiting_since) - Date.parse(b.waiting_since)) : []
  const late = (d: Todo) => Boolean(d.due && d.due < today), soon = [...tasks].sort((a, b) => a.priority - b.priority || (a.due ?? "9").localeCompare(b.due ?? "9")).slice(0, 10)
  const [nextLabel, nextHref] = nextFor(role), n = t.value, l = live.value, m = money?.value
  const now = new Date(), toronto = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", ...o }).format(now), hour = Number(toronto({ hour: "numeric", hourCycle: "h23" }))
  const first = needs[0], more = needs.length - 1
  const lead = first ? `${first.count} ${first.label}${more ? `, and ${more} more below` : ""}.` : failed ? "Not everything loaded, so check again in a moment." : "All clear. Nothing waits for you."
  const tiles: TodayTile[] = []
  if (n && (role === "admin" || role === "sales")) tiles.push(
    { label: "New leads", value: n.new_leads, href: "/staff/leads?tab=all&status=new", icon: <Inbox />, urgent: true },
    { label: "Open pool", value: n.pool, href: "/staff/leads?tab=pool", icon: <Users />, urgent: true },
    { label: "My leads", value: n.my_leads, href: "/staff/leads?tab=mine", icon: <UserRound /> },
    { label: "Visitors now", value: n.live_visitors, href: "/staff/visitors", icon: <Eye /> })
  if (n && role !== "finance") tiles.push({ label: "Open enquiries", value: n.open_enquiries, href: "/staff/enquiries", icon: <MessagesSquare /> })
  if (l && l.proposals_out !== null) tiles.push({ label: "Proposals out", value: l.proposals_out, href: "/staff/enquiries?status=proposal", icon: <FileSignature /> })
  if (m) tiles.push({ label: "Invoices open", value: m.open_invoices, href: "/staff/payments", icon: <Receipt /> }, { label: "Overdue", value: m.overdue_invoices, href: "/staff/payments", icon: <TimerOff />, urgent: true })
  if (l) tiles.push({ label: "Projects live", value: l.projects_live, href: "/staff/projects?status=live", icon: <FolderKanban /> }, { label: "Unread alerts", value: l.unread_alerts, href: "/staff/alerts", icon: <Bell />, urgent: true })
  return (<>
    <TodayHero link={Link} eyebrow={toronto({ weekday: "long", month: "long", day: "numeric" })} title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}`}
      lead={lead} actions={ACTIONS[role]} tiles={tiles} />
    {failed && <Failed>Some of this page could not load just now. Reload it in a moment; the rest of the portal works.</Failed>}
    <Notice q={await searchParams} />
    {n?.alerts.site.map((a) => <Failed key={a.id}><strong>{a.title}.</strong> {a.detail} {a.url && <Link href={a.url} className="underline">Open</Link>}</Failed>)}
    <Card title="Needs you now"><Needs rows={needs} none={<>Nothing waits for you. A good next step: <Link href={nextHref} className="underline text-white">{nextLabel}</Link>.</>} /></Card>
    {waiting.length > 0 && <Card title="Waiting for an answer" action={waiting.length > 5 ? <Link href="/staff/unanswered" className={BTN_QUIET}>See all {waiting.length}</Link> : null}>
      <ul className="today-rows">{waiting.slice(0, 5).map((x) => <li key={`${x.kind}-${x.id}`} className="today-row">
        <div className="today-row__main"><Link href={x.url} className="today-row__open text-white">{x.title}</Link>
          <p className="flex flex-wrap items-center gap-2 mt-1 text-sm font-mono text-white/60"><Badge tone={x.late ? "hot" : "muted"}>{waitWords(x.waiting_min)}</Badge><Badge>{x.kind === "lead" ? "Lead" : "Message"}</Badge>{x.who && <><span>{x.who}</span><span aria-hidden="true">·</span></>}<span>Owner: {x.owner ?? "Open pool"}</span></p></div>
      </li>)}</ul></Card>}
    <Card title="To do" action={<Link href="/staff/tasks" className={BTN_QUIET}>{tasks.length > 10 ? `See all ${tasks.length}` : "Add a task"}</Link>}>
      {soon.length ? <ul className="today-rows">{soon.map((d) => <li key={d.id} className="today-row">
        <div className="today-row__main">
          <p>{d.priority === 1 && <Badge tone="hot">urgent</Badge>} {d.url ? <Link href={d.url} className="today-row__open text-white">{d.title}</Link> : <span className="font-semibold text-white">{d.title}</span>}</p>
          {d.detail && <p className="text-sm font-mono text-white/60">{d.detail}</p>}
          <p className="text-xs font-mono text-white/60">{d.due && <>Due {longDate(d.due)} {late(d) && <Badge tone="hot">late</Badge>} · </>}Opened {when(d.created_at)}</p></div>
        <div className="today-row__acts"><Do name="todo_close" back="/staff" params={{ id: d.id }}><button data-bm="ghost" className={BTN_QUIET}>Done</button></Do><Do name="todo_snooze" back="/staff" params={{ id: d.id, "days:int": "1" }}><button data-bm="ghost" className={BTN_QUIET}>Tomorrow</button></Do></div>
      </li>)}</ul> : <Empty>No open tasks.</Empty>}
    </Card>
  </>)
}
