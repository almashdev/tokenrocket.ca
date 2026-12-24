import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import { planFrom, toParams } from "@/features/tools/plan"
import { ANSWERS, GROUPS, QUESTIONS, readAnswers, readiness, unanswered, weeksText } from "@/features/tools/readiness"
import { Problems, Result, ToolPage, toolMeta } from "@/features/tools/view"

export const metadata: Metadata = toolMeta("launch-readiness")

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = toParams(await searchParams), a = readAnswers(q), r = readiness(a), plan = planFrom("launch-readiness", q.toString()), open = unanswered(a)
  return (
    <ToolPage tool="launch-readiness" result={r && plan ? (
      <Result plan={plan} title="Your result">
        <p className="tl-score"><b>{r.score}</b> of 100</p>
        <div className="tl-meter" aria-hidden="true"><i style={{ width: `${r.score}%` }} /></div>
        <p className="text-white font-mono leading-relaxed">{r.verdict}</p>
        {r.gaps.length > 0 && <>
          <p className="text-sm text-white/70 font-mono leading-relaxed">Work on the gaps side by side and the longest takes about {weeksText(r.longest)}. One after another they take about {weeksText(r.total)}.</p>
          <h3 className="text-lg font-sans font-bold text-white">What to fix, in this order</h3>
          <ol className="tl-gaps">{r.gaps.map((g) => (
            <li key={g.id}><p className="font-sans font-semibold text-white">{g.fix}</p>
              <p className="text-sm text-white/70 font-mono">{g.blocking && <span className="tl-tag">Before a date</span>}{g.group}, {g.answer === "partly" ? "partly done" : "not started"}, about {weeksText(g.weeks)}</p></li>))}</ol>
        </>}
      </Result>) : q.has("check") ? <Problems items={open.map((x) => `Answer this one: ${x.ask}`)} /> : undefined}
      form={
        <form action="/tools/launch-readiness#result" method="get" className="tl-form">
          <input type="hidden" name="check" value="1" />
          {GROUPS.map((g) => (
            <fieldset key={g} className="tl-set"><legend>{g}</legend>
              {QUESTIONS.filter((x) => x.group === g).map((x) => (
                <fieldset key={x.id} className="tl-q"><legend>{x.ask}</legend>
                  <div className="tl-answers">{ANSWERS.map(([v, label]) => <label key={v} className="tl-pick"><input type="radio" name={x.id} value={v} defaultChecked={a[x.id] === v} required />{label}</label>)}</div>
                </fieldset>))}
            </fieldset>))}
          <Button type="submit" size="lg" className="bg-red-600 hover:bg-red-700 text-white font-sans font-semibold h-12 text-base sm:justify-self-start sm:px-8">{r ? "Update my score" : "Show my score"}</Button>
        </form>} />
  )
}
