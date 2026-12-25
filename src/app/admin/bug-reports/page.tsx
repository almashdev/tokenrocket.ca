import Link from "next/link"
import { Card, Notice, Tile } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { BugTable, STATUS_LABEL, type Bug } from "@/features/portal/bugs"
import { door } from "@/server/staff-session"

export const metadata = { title: "Bug reports" }

// Every report, newest first, for an Admin to triage. Filter by status.
export default async function BugReports({ searchParams }: { searchParams: Q }) {
  const q = await searchParams
  const st = q.status && ["new", "triaged", "fixed", "wont_fix", "open"].includes(q.status) ? q.status : "open"
  const r = await door<{ reports: Bug[]; counts: Record<string, number> }>("staff_read", "bug_reports", { status: st, mine: false })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Bug reports</h1>
    <Notice q={q} />
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{(["new", "triaged", "fixed", "wont_fix"] as const).map((k) => <Tile key={k} label={STATUS_LABEL[k]} value={r.counts[k] ?? 0} href={`/admin/bug-reports?status=${k}`} />)}</div>
    <p className="text-sm font-mono text-white/60">Showing {st === "open" ? "new and triaged" : st.replace("_", " ")} reports. <Link href="/admin/bug-reports" className="underline">Show open ones</Link>, or <Link href="/staff/bug-reports" className="underline">the ones I sent</Link>.</p>
    <Card><BugTable rows={r.reports} base="/admin/bug-reports" /></Card>
  </>)
}
