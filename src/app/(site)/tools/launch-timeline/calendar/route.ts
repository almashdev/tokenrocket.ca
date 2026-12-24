import { calendarFile } from "@/lib/ics"
import { today } from "@/features/tools/plan"
import { dayText, readScope, timeline } from "@/features/tools/timeline"

// The timeline as a calendar file: one all-day event a step.
export const dynamic = "force-dynamic"
export function GET(req: Request): Response {
  const q = new URL(req.url).searchParams, t = timeline(q.get("date") ?? "", readScope(q), today())
  if ("problem" in t) return new Response(t.problem, { status: 400, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } })
  const body = calendarFile(`Launch timeline ${dayText(t.launch)}`, t.steps.map((s) => ({ uid: `launch-${t.launch}-${s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60)}`, start: s.start, end: s.end, title: s.title })))
  return new Response(body, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="launch-timeline-${t.launch}.ics"`, "cache-control": "private, no-store", "x-robots-tag": "noindex" } })
}
