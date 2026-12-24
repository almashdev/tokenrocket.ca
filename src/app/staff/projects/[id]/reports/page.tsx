import Link from "next/link"
import { changeText, figureText, sourceText, type Report } from "@/features/account/reports"
import { Badge, BTN_QUIET, Card, Do, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { ReportForm } from "@/features/reports/ReportForm"
import type { FigureRow } from "@/features/reports/rows"
import { torontoToday } from "@/lib/dates"
import { longDate } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Project results reports" }

export interface StaffReports { project: { id: string; number: string; project_name: string; status: string; lead: string | null }; may_write: boolean; this_week: string; reports: Report[] }
const rowsOf = (r: Report): FigureRow[] => r.figures.map((f) => ({ id: f.id, label: f.label, value: f.value, unit: f.unit, source: f.source_url ?? f.source_note ?? "" }))

// One project's weekly results reports: write this week's, publish it, and correct an old one with a note the client sees.
export default async function ProjectReportsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const d = await door<StaffReports>("staff_read", "project_reports", { project_id: id })
  const back = `/staff/projects/${id}/reports`, published = d.reports.filter((r) => r.status === "published"), drafts = d.reports.filter((r) => r.status === "draft")
  const last = d.reports[0], open = ["deposit_paid", "live", "delivered"].includes(d.project.status)
  const carried: FigureRow[] = (last?.figures ?? []).map((f) => ({ label: f.label, value: "", unit: f.unit, source: f.source_url ?? f.source_note ?? "", carried: true }))
  return (<>
    <p className="text-sm font-mono text-white/50"><Link href="/staff/client-reports" className="underline">Results reports</Link> / <Link href={`/staff/projects/${id}`} className="underline">{d.project.number}</Link></p>
    <h1 className="text-2xl font-sans font-extrabold text-white">Results reports for {d.project.project_name}</h1>
    <Notice q={q} />
    {!d.may_write && <p className="text-sm font-mono text-white/70">You can read these. The delivery lead ({d.project.lead ?? "not assigned yet"}) or an Admin writes them.</p>}
    {d.may_write && drafts.map((r) => <Card key={r.id} title={`Draft: week of ${longDate(r.week_start)}`} action={<Do name="report_discard" back={back} params={{ id: r.id }}><button data-bm="ghost" className={BTN_QUIET}>Throw away</button></Do>}>
      <ReportForm project={id} id={r.id} week={r.week_start} weekMax={d.this_week} published={false} start={rowsOf(r)} summary={r.summary} next={r.next_steps} /></Card>)}
    {d.may_write && open && !d.reports.some((r) => r.week_start === d.this_week) && <Card title="This week's report">
      {last && <p className="text-sm font-mono text-white/70">The figures of the last report are listed. Write this week&apos;s numbers: a row with no number is left out.</p>}
      <ReportForm project={id} week={d.this_week} weekMax={torontoToday()} published={false} start={carried} summary="" next="" /></Card>}
    <Card title="Published reports">
      {published.length ? published.map((r) => { const at = published.indexOf(r); return (
        <details key={r.id} open={at === 0} className="rounded-lg border border-white/10 p-4">
          <summary className="cursor-pointer min-h-10 flex flex-wrap items-center gap-2 text-white font-sans font-semibold">Week of {longDate(r.week_start)}<span className="font-mono text-xs text-white/50">sent {when(r.published_at)}</span>{r.corrections.length > 0 && <Badge tone="warm">corrected</Badge>}</summary>
          <div className="space-y-3 pt-3">
            <Table head={["Figure", "Value", "Change", "Source"]} rows={r.figures.map((f) => [f.label, figureText(f), changeText(published, at, f), f.source_url ? <a key="s" href={f.source_url} target="_blank" rel="noopener noreferrer" className="underline">{sourceText(f)}</a> : f.source_note])} />
            <p className="text-sm font-mono text-white/80 whitespace-pre-line">{r.summary}</p><p className="text-sm font-mono text-white/80 whitespace-pre-line">Next: {r.next_steps}</p>
            {r.corrections.map((c) => <p key={c.at} className="text-sm font-mono text-amber-300">Corrected {when(c.at)}: {c.note}</p>)}
            {d.may_write && <details><summary className="cursor-pointer min-h-10 inline-flex items-center underline text-sm font-mono text-white/80">Correct this report</summary>
              <div className="pt-3"><ReportForm project={id} id={r.id} week={r.week_start} weekMax={d.this_week} published start={rowsOf(r)} summary={r.summary} next={r.next_steps} /></div></details>}
          </div></details>) }) : <Empty>Nothing published yet. The client sees a report as soon as you publish it.</Empty>}
    </Card>
  </>)
}
