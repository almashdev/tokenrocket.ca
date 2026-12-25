import Link from "next/link"
import { notFound } from "next/navigation"
import { PrintButton } from "@/features/account/PrintButton"
import { Trend } from "@/features/account/Trend"
import { changeText, figureText, numText, series, sourceText, type ProjectReports } from "@/features/account/reports"
import { BOX, BTN_QUIET, H1, H2 } from "@/features/account/ui"
import { rpc } from "@/lib/db/repo"
import { longDate } from "@/lib/money"
import { requireClient } from "@/server/client-session"

const PAPER = "print:border-black/30 print:bg-white print:break-inside-avoid"
// The client's weekly results: the newest report first, or the week in the address. Every figure says where it comes from.
export default async function ClientReports({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ week?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const c = await requireClient(`/account/projects/${id}/reports`)
  const p = /^[0-9a-f-]{36}$/.test(id) ? await rpc<ProjectReports | null>("client_reports", { p_client: c.id, p_project: id }) : null
  if (!p) notFound()
  const found = p.reports.findIndex((r) => r.week_start === q.week), at = Math.max(found, 0), r = p.reports[at]
  const here = `/account/projects/${p.id}/reports`
  return (<div className="space-y-6 print:text-black">
    <p className="font-mono text-sm text-white/60 print:hidden"><Link href="/account" className="underline">Projects</Link> / <Link href={`/account/projects/${p.id}`} className="underline">{p.number}</Link> / Results</p>
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className={`${H1} print:text-black`}>Results for {p.project_name}</h1>{r && <PrintButton className={`${BTN_QUIET} print:hidden`} />}</div>
    {!r ? <section className={BOX}><p className="font-mono text-sm text-white/70">No report yet. While the work is live, your lead publishes one each week: the figures, where each one comes from, and what is next. We email you when it is ready.</p></section> : <>
      {q.week && found < 0 && <p role="status" className="font-mono text-sm text-amber-200">There is no report for that week. This is the newest one.</p>}
      <p className="font-mono text-white/80 print:text-black">Week of {longDate(r.week_start)}. Published {longDate(r.published_at)}.</p>
      {r.corrections.map((x) => <p key={x.at} className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 font-mono text-sm text-amber-100 print:text-black" data-testid="correction">Corrected {longDate(x.at)}: {x.note}</p>)}
      <section aria-labelledby="figures"><h2 id="figures" className="sr-only">Figures</h2>
        <ul className="grid gap-4 sm:grid-cols-2">{r.figures.map((f) => (
          <li key={f.id} className={`${BOX} ${PAPER}`} data-testid="figure">
            <h3 className="font-mono text-sm text-white/70 print:text-black">{f.label}</h3>
            <p className="text-2xl font-sans font-extrabold text-white print:text-black">{figureText(f)}</p>
            <p className="font-mono text-sm text-white/80 print:text-black">{changeText(p.reports, at, f)}</p>
            <Trend label={f.label} unit={f.unit} points={series(p.reports, at, f)} />
            <p className="font-mono text-xs text-white/60 print:text-black">Source: {f.source_url ? <a href={f.source_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">{sourceText(f)}</a> : f.source_note}</p>
          </li>))}</ul></section>
      <section className={`${BOX} ${PAPER}`} aria-labelledby="sum"><h2 id="sum" className={`${H2} print:text-black`}>What happened</h2><p className="font-mono text-sm text-white/80 whitespace-pre-line print:text-black">{r.summary}</p></section>
      <section className={`${BOX} ${PAPER}`} aria-labelledby="nxt"><h2 id="nxt" className={`${H2} print:text-black`}>What is next</h2><p className="font-mono text-sm text-white/80 whitespace-pre-line print:text-black">{r.next_steps}</p></section>
      {p.reports.length > 1 && <section className={`${BOX} print:hidden`} aria-labelledby="all"><h2 id="all" className={H2}>Every week</h2>
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Every week's figures"><table className="min-w-full font-mono text-sm">
          <thead><tr className="text-left text-white/60"><th scope="col" className="py-2 pr-4">Week of</th><th scope="col" className="py-2">Figures</th></tr></thead>
          <tbody>{p.reports.map((x, i) => <tr key={x.id} className="border-t border-white/10 align-top"><th scope="row" className="text-left py-2 pr-4 font-normal whitespace-nowrap">{i === at ? <span className="text-white" aria-current="page">{longDate(x.week_start)}</span> : <Link href={`${here}?week=${x.week_start}`} className="underline text-red-400">{longDate(x.week_start)}</Link>}</th>
            <td className="py-2 text-white/80">{x.figures.map((f) => `${f.label}: ${numText(f.value)} ${f.unit}`).join(". ")}</td></tr>)}</tbody></table></div></section>}
    </>}
  </div>)
}
