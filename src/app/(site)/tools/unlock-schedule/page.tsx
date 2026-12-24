import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { planFrom, toolPath, toParams } from "@/features/tools/plan"
import { EXAMPLE, MAX_GROUPS, num, pctText, readGroups, shareOf, unlock, type Unlock } from "@/features/tools/unlock"
import { Problems, Result, ToolPage, toolMeta } from "@/features/tools/view"

export const metadata: Metadata = toolMeta("unlock-schedule")

/** One line: the share of the supply unlocked by each month. Hover a month for its figures; the table below has them all. */
function Chart({ u }: { u: Unlock }) {
  const w = 1000, h = 100, n = u.rows.length, step = w / n, y = (t: bigint) => h - Number((t * 10000n) / u.supply) / 100
  // each month is a flat step: tokens unlock on a day, not little by little
  const line = u.rows.map((r, i) => `${i ? "V" : `M0 ${y(r.total)}`}${i ? y(r.total) : ""}H${(i + 1) * step}`).join("")
  const ticks = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * u.last)))]
  return (
    <figure className="tl-chart">
      <figcaption>Share of the total supply unlocked, by month</figcaption>
      <div className="tl-chart__y" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`The unlocked share goes from ${shareOf(u.rows[0]!.total, u.supply)} in month 0 to 100% in month ${u.last}. The table has every month.`}>
        {[0, 50, 100].map((g) => <line key={g} x1="0" x2={w} y1={g} y2={g} stroke="rgb(255 255 255 / .16)" vectorEffect="non-scaling-stroke" />)}
        <path d={`${line}V${h}H0Z`} fill="#ef4444" fillOpacity=".22" />
        <path d={line} fill="none" stroke="#ef4444" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {u.rows.map((r, i) => <rect key={r.month} x={i * step} y="0" width={step} height={h}><title>{`Month ${r.month}: ${num(r.total)} unlocked, ${shareOf(r.total, u.supply)} of the supply`}</title></rect>)}
      </svg>
      <div className="tl-chart__x" aria-hidden="true">{ticks.map((t) => <span key={t}>{t ? `Month ${t}` : "Start"}</span>)}</div>
    </figure>
  )
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = toParams(await searchParams), groups = readGroups(q), asked = q.has("supply") || groups.length > 0
  const u = unlock(q.get("supply") ?? "", groups), plan = planFrom("unlock-schedule", q.toString())
  const rows = Math.min(MAX_GROUPS, Math.max(4, groups.length + 1))
  return (
    <ToolPage tool="unlock-schedule" result={!("problems" in u) && plan ? (
      <Result plan={plan} title="Your unlock schedule" extra={<a className="tl-btn" href={`${toolPath("unlock-schedule")}/csv?${plan.query}`} rel="nofollow" download>Download CSV</a>}>
        <p className="text-white/80 font-mono leading-relaxed">{num(u.rows[0]!.total)} of {num(u.supply)} tokens ({shareOf(u.rows[0]!.total, u.supply)}) unlock at the start. {u.last > 0 ? `Everything is unlocked by month ${u.last}.` : "Nothing unlocks after that."}</p>
        <Chart u={u} />
        <ul className="text-sm text-white/70 font-mono space-y-1 list-disc pl-5">{u.groups.map((g, i) => <li key={i}><strong className="text-white">{g.name}</strong>: {num(g.tokens)} tokens, {pctText(g.bp)}% of the supply</li>)}</ul>
        <div className="tl-scroll" tabIndex={0} role="region" aria-label="Unlocked amount by month">
          <table className="tl-table"><thead><tr><th scope="col">Month</th><th scope="col">Unlocked this month</th><th scope="col">Unlocked in all</th><th scope="col">Share</th></tr></thead>
            <tbody>{u.rows.map((r) => <tr key={r.month}><th scope="row">{r.month === 0 ? "Start" : r.month}</th><td>{num(r.added)}</td><td>{num(r.total)}</td><td>{shareOf(r.total, u.supply)}</td></tr>)}</tbody></table>
        </div>
      </Result>) : asked && "problems" in u ? <Problems items={u.problems} /> : undefined}
      form={
        <form action="/tools/unlock-schedule#result" method="get" className="tl-form">
          <p className="text-sm text-white/70 font-mono">Not sure how to fill it in? <Link href={`/tools/unlock-schedule?${EXAMPLE}`} rel="nofollow" prefetch={false} className="underline text-white">See an example</Link>. Its numbers only show how the form works.</p>
          <label className="tl-field sm:max-w-xs">Total supply (tokens)<input name="supply" inputMode="numeric" autoComplete="off" required maxLength={24} placeholder="1,000,000,000" defaultValue={q.get("supply") ?? ""} /></label>
          {Array.from({ length: rows }, (_, i) => { const g = groups[i], k = i + 1; return (
            <fieldset key={k} className="tl-set"><legend>Group {k}{k > 1 && !g ? <span className="font-mono font-normal text-sm text-white/60"> (optional)</span> : null}</legend>
              <div className="tl-group">
                <label className="tl-field">Name<input name={`n${k}`} maxLength={40} autoComplete="off" placeholder={["Community", "Team", "Treasury", "Early backers"][i] ?? "Name"} defaultValue={g?.name} /></label>
                <label className="tl-field">Percent of supply<input name={`p${k}`} inputMode="decimal" autoComplete="off" maxLength={8} defaultValue={g?.percent} /></label>
                <label className="tl-field">Percent at start<input name={`u${k}`} inputMode="decimal" autoComplete="off" maxLength={8} placeholder="0" defaultValue={g?.start} /></label>
                <label className="tl-field">Cliff, months<input name={`c${k}`} inputMode="numeric" autoComplete="off" maxLength={3} placeholder="0" defaultValue={g?.cliff} /></label>
                <label className="tl-field">Unlocks over, months<input name={`m${k}`} inputMode="numeric" autoComplete="off" maxLength={3} placeholder="0" defaultValue={g?.months} /></label>
              </div>
            </fieldset>) })}
          {rows < MAX_GROUPS && <p className="text-sm text-white/60 font-mono">Need more groups? Fill these in and press the button: a new empty group appears, up to {MAX_GROUPS}.</p>}
          <Button type="submit" size="lg" className="bg-red-600 hover:bg-red-700 text-white font-sans font-semibold h-12 text-base sm:justify-self-start sm:px-8">{plan ? "Update my schedule" : "Show my schedule"}</Button>
        </form>} />
  )
}
