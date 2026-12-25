import { toParams } from "@/features/tools/plan"
import { readGroups, unlock, unlockCsv } from "@/features/tools/unlock"

// The unlock schedule as a spreadsheet file, with one column a group.
export const dynamic = "force-dynamic"
export function GET(req: Request): Response {
  const q = toParams(Object.fromEntries(new URL(req.url).searchParams)), u = unlock(q.get("supply") ?? "", readGroups(q))
  if ("problems" in u) return new Response(u.problems.join("\n"), { status: 400, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } })
  return new Response(unlockCsv(u), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="unlock-schedule.csv"', "cache-control": "private, no-store", "x-robots-tag": "noindex" } })
}
