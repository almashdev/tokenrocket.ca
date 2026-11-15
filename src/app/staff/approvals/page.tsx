import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { refundAct } from "@/server/actions/projects"
import { door, requireStaff } from "@/server/staff-session"

interface A { id: string; project_id: string; number: string; client_name: string; amount_cents: number; currency: string; reason: string; status: string; asked_by: string; mine: boolean; decided_by: string | null; created_at: string; error: string | null }

// Refunds above the Finance limit wait here for an Admin who did not ask for them. Finance sees where theirs stand.
export default async function Approvals({ searchParams }: { searchParams: Q }) {
  const [me, q] = await Promise.all([requireStaff(), searchParams])
  const r = await door<{ rows: A[] }>("staff_read", "approvals", {})
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Approvals</h1>
    <Notice q={q} />
    <Card>{r.rows.length ? <Table head={["Asked", "Project", "Client", "Refund", "Reason", "Asked by", "Status", ""]} rows={r.rows.map((a) => [when(a.created_at), <Link key="p" href={`/staff/projects/${a.project_id}`} className="underline">{a.number}</Link>, a.client_name,
      money(a.amount_cents, a.currency), a.reason, a.asked_by, <Badge key="s" tone={a.status === "waiting" ? "hot" : a.status === "done" ? "ok" : "muted"}>{a.status}{a.decided_by ? `, ${a.decided_by}` : ""}</Badge>,
      a.status === "waiting" && me.role === "admin" ? (a.mine ? <span key="m" className="text-white/50">Another Admin decides</span> : <div key="d" className="flex gap-2">
        <form action={refundAct}><input type="hidden" name="action" value="decide" /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="approve" value="true" /><input type="hidden" name="back" value="/staff/approvals" /><button className={BTN}>Approve and refund</button></form>
        <form action={refundAct}><input type="hidden" name="action" value="decide" /><input type="hidden" name="id" value={a.id} /><input type="hidden" name="approve" value="false" /><input type="hidden" name="back" value="/staff/approvals" /><button className={BTN_QUIET}>Decline</button></form></div>) : null])} />
      : <Empty>Nothing waits for approval.</Empty>}</Card>
  </>)
}
