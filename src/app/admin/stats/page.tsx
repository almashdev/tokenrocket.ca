import { BTN_QUIET, Card, Do, INPUT, Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Results stats" }

interface Stat { code: string; value: number; suffix: string; label: string; source_note: string | null }
// Results stats appear on the site only with a source note on file (what the number is counted from, and when).
export default async function Stats({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: Stat[] }>("admin_read", "stats")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Results stats</h1>
    <Notice q={await searchParams} />
    <Card><p className="text-sm font-mono text-white/70">A stat shows on the home page only when it has a source note of at least ten characters: where the number comes from and the date it was counted. Clear the note to hide it.</p>
      {r.rows.map((x) => (
        <Do key={x.code} admin name="stat_save" back="/admin/stats" params={{ code: x.code }} className="grid md:grid-cols-[1fr_8rem_1.6fr_auto] gap-2 items-center border-t border-white/5 pt-3">
          <span className="text-sm font-mono text-white/80">{x.label} <span className={x.source_note ? "text-emerald-300" : "text-amber-300"}>({x.source_note ? "shown" : "hidden"})</span></span>
          <input name="p.value" aria-label={`${x.label} value`} defaultValue={x.value} inputMode="numeric" className={INPUT} />
          <input name="p.source_note" aria-label={`${x.label} source`} defaultValue={x.source_note ?? ""} placeholder="Source and date" className={INPUT} maxLength={300} />
          <button data-bm="ghost" className={BTN_QUIET}>Save</button>
        </Do>))}
    </Card>
  </>)
}
