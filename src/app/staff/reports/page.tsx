import { sourceName } from "@/lib/source-words";
import { BTN_QUIET, Card, Empty, INPUT, Notice, Table, Tile, TILE_PAIRS } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { figures, HEAD, MONEY_HELP, projectName, type ProjectMoney } from "@/features/portal/project-money"
import { waitWords } from "@/features/portal/wait"
import { longDate } from "@/lib/dates"
import { money } from "@/lib/money"
import { dateWords } from "@/lib/dates"
import { DbError } from "@/lib/db/repo"
import { door, requireStaff } from "@/server/staff-session"

export const metadata = { title: "Reports" }

interface Rep { weeks: Array<{ week: string; leads: number; won: number; proposals_sent: number; proposals_accepted: number; median_reply_min: number | null }>
  sources: Array<{ source: string; leads: number; won: number }>; money: Array<{ month: string; currency: string; cents: number }> }
// Twelve weeks of the funnel, where leads come from, and the months of money received (Admin and Finance see the money,
// and what each project made and cost: 0161).
export default async function Reports({ searchParams }: { searchParams: Q }) {
  const q = await searchParams, s = await requireStaff(), sees = s.role === "admin" || s.role === "finance"
  const [r, m] = await Promise.all([door<Rep>("staff_read", "reports"), sees ? door<ProjectMoney>("staff_read", "project_money", { from: q.from ?? "", to: q.to ?? "" }).catch((e: unknown) => { if (e instanceof DbError) return e.message; throw e }) : null])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Reports</h1>
    <Notice q={q} />
    {typeof m === "string" ? <p role="alert" className="text-sm font-sans text-red-200">{m} <a href="/staff/reports" className="underline">Show the last six months</a></p> : m && <Made m={m} />}
    <Card title="Funnel by week">
      <Table figures list={{ tools: false }} head={["Week of", "New leads", "Won", "Proposals sent", "Proposals accepted", "Median first reply"]} rows={r.weeks.map((w) => [longDate(w.week), w.leads, w.won, w.proposals_sent, w.proposals_accepted, w.median_reply_min === null ? "no replies" : waitWords(w.median_reply_min)])} />
    </Card>
    <Card title="Where leads came from (90 days)">{r.sources.length ? <Table figures list={{ tools: false }} head={["Source", "Leads", "Won"]} rows={r.sources.map((s) => [sourceName(s.source), s.leads, s.won])} /> : <Empty>No leads in the last 90 days.</Empty>}</Card>
    {r.money.length > 0 && <Card title="Money received by month (after refunds)"><Table figures list={{ tools: false }} head={["Month", "Currency", "Received"]} rows={r.money.map((m) => [dateWords(m.month), m.currency.toUpperCase(), money(m.cents, m.currency)])} /></Card>}
  </>)
}

/** Money made and cost per project and per month, each currency on its own line, with the CSV of the same months. */
const Made = ({ m }: { m: ProjectMoney }) => (
  <Card title="Money made and cost by project" action={<a href={`/staff/reports/export?from=${m.from}&to=${m.to}`} data-bm="ghost" className={BTN_QUIET}>Download (CSV)</a>}>
    <p className="text-sm font-sans text-white/70">{MONEY_HELP}</p>
    <form className="flex flex-wrap gap-2 items-end"><label className="text-sm font-sans text-white/70">From<input type="month" name="from" defaultValue={m.from} className={INPUT} /></label><label className="text-sm font-sans text-white/70">To<input type="month" name="to" defaultValue={m.to} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Show</button></form>
    {m.totals.length === 0 ? <Empty>No money in or out in these months.</Empty> : <>
      {m.totals.map((t) => <div key={t.currency} className={TILE_PAIRS}><Tile label={`Money made, ${t.currency.toUpperCase()}`} value={money(t.made_cents, t.currency)} /><Tile label={`Cost, ${t.currency.toUpperCase()}`} value={money(t.cost_cents, t.currency)} /><Tile label={`Left, ${t.currency.toUpperCase()}`} value={money(t.left_cents, t.currency)} /></div>)}
      <h3 className="text-sm font-sans font-semibold text-white/80">By project</h3>
      <Table figures head={["Project", ...HEAD]} rows={m.projects.map((p) => [p.project_id ? <a key="p" href={`/staff/projects/${p.project_id}`} className="underline">{projectName(p)}</a> : p.name, ...figures(p)])} />
      <h3 className="text-sm font-sans font-semibold text-white/80">By month</h3>
      <Table figures head={["Month", ...HEAD]} rows={m.months.map((x) => [dateWords(x.month), ...figures(x)])} />
      <h3 className="text-sm font-sans font-semibold text-white/80">Each project by month</h3>
      <Table figures head={["Month", "Project", ...HEAD]} rows={m.rows.map((x) => [dateWords(x.month), projectName(x), ...figures(x)])} />
    </>}
  </Card>)
