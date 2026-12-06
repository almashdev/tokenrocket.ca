import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

interface Task { id: string; title: string; detail: string | null; priority: number; due: string | null; role: string | null; assignee: string | null; url: string | null; created_at: string; snoozed: boolean; mine: boolean }
const ROLES = ["admin", "sales", "delivery", "finance"]
// Every To do the person may see in one list, with a form to add one. An Admin can give a task to a person or a role.
export default async function Tasks({ searchParams }: { searchParams: Promise<Awaited<Q> & { mine?: string }> }) {
  const q = await searchParams
  const mine = q.mine === "1"
  const r = await door<{ open: Task[]; done: Array<{ id: string; title: string; done_at: string; url: string | null }>; staff: Array<{ id: string; name: string; role: string }> }>("staff_read", "tasks", { mine, limit: 200 })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Tasks</h1>
    <Notice q={q} />
    <nav aria-label="Task lists" className="flex gap-2">{[["Mine and my role", "/staff/tasks", !mine], ["Only mine", "/staff/tasks?mine=1", mine]].map(([label, href, on]) => <Link key={String(href)} href={String(href)} aria-current={on ? "page" : undefined} className={`px-4 py-2 rounded-full text-sm font-sans font-semibold border ${on ? "bg-red-600 border-red-600 text-white" : "border-white/15 text-white/70 hover:text-white"}`}>{String(label)}</Link>)}</nav>
    <Card title="Add a task">
      <Do name="task_add" back="/staff/tasks" className="grid md:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-3 items-end">
        <label className="text-xs font-mono text-white/50">What needs doing<input name="p.title" required minLength={3} maxLength={200} className={INPUT} /></label>
        <label className="text-xs font-mono text-white/50">Due<input type="date" name="p.due" className={INPUT} /></label>
        <label className="text-xs font-mono text-white/50">How soon<select name="p.priority:int" defaultValue="2" className={INPUT}><option value="1" className="bg-gray-900">Urgent</option><option value="2" className="bg-gray-900">Normal</option><option value="3" className="bg-gray-900">When there is time</option></select></label>
        {r.staff.length ? <label className="text-xs font-mono text-white/50">Give to<select name="p.assignee_id" defaultValue="" className={INPUT}><option value="" className="bg-gray-900">Me, or the role below</option>{r.staff.map((s) => <option key={s.id} value={s.id} className="bg-gray-900">{s.name} ({s.role})</option>)}</select></label>
          : <span className="hidden md:block" />}
        <button data-bm="primary" className={BTN}>Add</button>
        {r.staff.length > 0 && <label className="text-xs font-mono text-white/50 md:col-span-2">Or give to a whole role<select name="p.role" defaultValue="" className={INPUT}><option value="" className="bg-gray-900">No role</option>{ROLES.map((x) => <option key={x} value={x} className="bg-gray-900">{x}</option>)}</select></label>}
        <label className="text-xs font-mono text-white/50 md:col-span-5">Details (optional)<textarea name="p.detail" rows={2} maxLength={1000} className="min-h-10 px-3 py-2 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full" /></label>
      </Do>
    </Card>
    <Card title={`Open (${r.open.length})`}>
      {r.open.length ? <Table head={["Task", "Due", "For", "Opened", ""]} rows={r.open.map((t) => [
        <span key="t">{t.priority === 1 && <Badge tone="hot">urgent</Badge>} {t.snoozed && <Badge>snoozed</Badge>} {t.url ? <Link href={t.url} className="underline text-white">{t.title}</Link> : t.title}{t.detail && <span className="block text-white/50">{t.detail}</span>}</span>,
        t.due ?? "", t.assignee ?? (t.role ? `Role: ${t.role}` : "Everyone"), when(t.created_at),
        <div key="a" className="flex gap-2"><Do name="todo_close" back="/staff/tasks" params={{ id: t.id }}><button data-bm="ghost" className={BTN_QUIET}>Done</button></Do><Do name="todo_snooze" back="/staff/tasks" params={{ id: t.id, "days:int": "1" }}><button data-bm="ghost" className={BTN_QUIET}>Tomorrow</button></Do></div>])} /> : <Empty>Nothing to do right now.</Empty>}
    </Card>
    <Card title="Done in the last 30 days">{r.done.length ? <Table head={["Task", "Done"]} rows={r.done.map((t) => [t.url ? <Link key="t" href={t.url} className="underline">{t.title}</Link> : t.title, when(t.done_at)])} /> : <Empty>Nothing finished yet.</Empty>}</Card>
  </>)
}
