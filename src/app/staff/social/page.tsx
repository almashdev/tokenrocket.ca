import { BTN, BTN_QUIET, Badge, Card, Do, Empty, INPUT, Notice } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

interface Plan { month: string; rows: Array<{ id: string; channel: string; planned_on: string; title: string; body: string; status: string; approved_by: string | null }> }

// The monthly social content calendar: drafts for every channel, planned on the 20th for the month ahead. Staff edit, approve
// or skip each one. Nothing is marked posted until it is approved, and TokenRocket posts nothing by itself: a person posts it.
export default async function Social({ searchParams }: { searchParams: Promise<{ error?: string; done?: string; month?: string }> }) {
  const sp = await searchParams
  const p = await door<Plan>("staff_read", "social", /^\d{4}-\d{2}(-\d{2})?$/.test(sp.month ?? "") ? { month: sp.month } : {})
  const back = `/staff/social?month=${p.month.slice(0, 7)}-01`
  const tone = (s: string) => (s === "approved" ? "ok" : s === "posted" ? "muted" : s === "skipped" ? "muted" : "warm") as "ok" | "muted" | "warm"
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Social calendar, {p.month.slice(0, 7)}</h1>
    <Notice q={sp} />
    <p className="text-sm font-mono text-white/60">Each draft is a starting point. Write the final words, approve it, post it yourself, then mark it posted.</p>
    {p.rows.length === 0 ? <Empty>No plan for this month yet. It is drafted on the 20th for the month ahead.</Empty> : p.rows.map((r) => (
      <Card key={r.id} title={`${r.planned_on}  ${r.channel}`} action={<Badge tone={tone(r.status)}>{r.status}</Badge>}>
        <Do name="social_decide" back={back} params={{ id: r.id }} className="grid gap-2">
          <input name="p.title" defaultValue={r.title} maxLength={160} className={INPUT} aria-label="Title" disabled={r.status === "posted"} />
          <textarea name="p.body" defaultValue={r.body} maxLength={2000} rows={3} className={INPUT} aria-label="Post text" disabled={r.status === "posted"} />
          <div className="flex flex-wrap gap-2">
            <button name="p.action" value="save" data-bm="ghost" className={BTN_QUIET} disabled={r.status === "posted"} title={r.status === "posted" ? 'Already posted.' : undefined}>Save (back to draft)</button>
            <button name="p.action" value="approve" data-bm="primary" className={BTN} disabled={r.status !== "draft"} title={r.status !== "draft" ? 'Only a draft can be approved.' : undefined}>Approve</button>
            <button name="p.action" value="posted" data-bm="ghost" className={BTN_QUIET} disabled={r.status !== "approved"} title={r.status !== "approved" ? 'Approve it first.' : undefined}>Mark as posted</button>
            <button name="p.action" value="skip" data-bm="ghost" className={BTN_QUIET} disabled={r.status === "posted" || r.status === "skipped"} title={r.status === "posted" ? 'Already posted.' : r.status === "skipped" ? 'Already skipped.' : undefined}>Skip</button>
          </div>
          {r.approved_by ? <p className="text-xs font-mono text-white/50">Approved by {r.approved_by}</p> : null}
        </Do>
      </Card>))}
  </>)
}
