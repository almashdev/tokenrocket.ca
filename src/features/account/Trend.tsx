import { longDate } from "@/lib/money"
import { dayMonth } from "@/lib/dates"
import { figureText, plot, type Point } from "./reports"

const W = 300, H = 56
/** One figure over the weeks as a line (inline SVG, drawn on the server). Each point says its week and value; the table on the page holds the same numbers. */
export function Trend({ label, unit, points }: { label: string; unit: string; points: Point[] }) {
  if (points.length < 2) return <p className="text-xs font-mono text-white/60 print:text-black">The line starts with the second week.</p>
  const at = plot(points, W, H), first = points[0]!, last = points.at(-1)!, end = at.at(-1)!
  return (
    <figure className="space-y-1">
      <svg viewBox={`-8 -8 ${W + 16} ${H + 16}`} className="w-full h-auto" role="img" aria-label={`${label} from ${figureText({ value: first.value, unit })} in the week of ${longDate(first.week)} to ${figureText({ value: last.value, unit })} in the week of ${longDate(last.week)}`}>
        <line x1={0} x2={W} y1={H} y2={H} className="stroke-white/15 print:stroke-black/30" strokeWidth={1} />
        <polyline points={at.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" className="stroke-red-500" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={end.x} cy={end.y} r={4} className="fill-red-500" />
        {at.map((p, i) => <circle key={points[i]!.week} cx={p.x} cy={p.y} r={10} fill="transparent" className="hover:stroke-white/60" strokeWidth={1}><title>{`Week of ${longDate(points[i]!.week)}: ${figureText({ value: points[i]!.value, unit })}`}</title></circle>)}
      </svg>
      <figcaption className="flex justify-between text-xs font-mono text-white/60 print:text-black"><span>{dayMonth(first.week)}</span><span>{dayMonth(last.week)}</span></figcaption>
    </figure>)
}
