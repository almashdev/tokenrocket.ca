import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import { planFrom, today, toolPath, toParams } from "@/features/tools/plan"
import { SCOPE, dayText, daysBetween, readScope, stepDates, timeline } from "@/features/tools/timeline"
import { Problems, Result, ToolPage, toolMeta } from "@/features/tools/view"

export const metadata: Metadata = toolMeta("launch-timeline")

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = toParams(await searchParams), day = today(), asked = q.has("date"), scope = asked ? readScope(q) : SCOPE.map(([id]) => id)
  const t = timeline(q.get("date") ?? "", scope, day), plan = planFrom("launch-timeline", q.toString(), day)
  const end = "problem" in t ? "" : t.steps.reduce((m, s) => (s.end > m ? s.end : m), t.launch)
  const at = (d: string) => ("problem" in t ? 0 : (daysBetween(t.first, d) / (daysBetween(t.first, end) + 1)) * 100)
  return (
    <ToolPage tool="launch-timeline" result={!("problem" in t) && plan ? (
      <Result plan={plan} title={`Launch on ${dayText(t.launch)}`} extra={<a className="tl-btn" href={`${toolPath("launch-timeline")}/calendar?${plan.query}`} rel="nofollow" download>Add to my calendar (.ics)</a>}>
        {t.late > 0
          ? <div role="alert" className="tl-problems"><p className="font-sans font-bold text-white">This date is too close</p><p>{t.late} of {t.steps.length} steps should have started already. With this scope, the first date that fits is {dayText(t.earliest)}. Move the date, or take out work that is already done.</p></div>
          : <p className="text-white/80 font-mono leading-relaxed">The first step starts on {dayText(t.first)}. Every step fits before the launch.</p>}
        <ol className="tl-steps">{t.steps.map((s) => (
          <li key={s.title} className={s.title === "Launch day" ? "is-launch" : undefined}>
            <span className="tl-steps__t">{s.title}</span>
            <span className="tl-steps__d">{stepDates(s)}{s.late && <span className="tl-tag" style={{ marginLeft: ".5rem" }}>Late</span>}</span>
            <span className="tl-track" aria-hidden="true"><i style={{ left: `${at(s.start)}%`, width: `${(s.days / (daysBetween(t.first, end) + 1)) * 100}%` }} /><b style={{ left: `${at(t.launch)}%` }} /></span>
          </li>))}</ol>
        <p className="text-xs text-white/60 font-mono no-print">The white line on each bar is launch day.</p>
      </Result>) : asked && "problem" in t ? <Problems items={[t.problem]} /> : undefined}
      form={
        <form action="/tools/launch-timeline#result" method="get" className="tl-form">
          <label className="tl-field sm:max-w-xs">Launch date<input type="date" name="date" required min={day} defaultValue={q.get("date") ?? ""} /></label>
          <fieldset className="tl-set"><legend>What is in scope?</legend>
            <p className="text-sm text-white/70 font-mono">Leave out work that is already done or that you do not need.</p>
            <div className="tl-scope">{SCOPE.map(([id, label]) => <label key={id} className="tl-pick"><input type="checkbox" name="scope" value={id} defaultChecked={scope.includes(id)} />{label}</label>)}</div>
          </fieldset>
          <Button type="submit" size="lg" className="bg-red-600 hover:bg-red-700 text-white font-sans font-semibold h-12 text-base sm:justify-self-start sm:px-8">{plan ? "Update my timeline" : "Show my timeline"}</Button>
        </form>} />
  )
}
