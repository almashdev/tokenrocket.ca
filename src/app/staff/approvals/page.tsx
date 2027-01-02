import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { Q } from "@/features/portal/types"
import { chainName, txUrl } from "@/lib/crypto/chains"
import { refundLine } from "@/features/proposal/words"
import { money } from "@/lib/money"
import { requireStaff, door } from "@/server/staff-session"

export const metadata = { title: "Approvals and refunds" }

interface A { id: string; project_id: string; number: string; client_name: string; amount_cents: number; currency: string; reason: string; credit?: boolean; owes_cents?: number; status: string; asked_by: string; mine: boolean; decided_by: string | null
  created_at: string; coin: string; chain: string; to_address: string; tx_hash: string | null; sent_by: string | null; sent_at: string | null }

// Refunds: above the Finance limit they wait here for an Admin who did not ask for them. Approved, someone sends the
// coin from our wallet (never from this site) and records the transaction hash; the client is told with it.
export default async function Approvals({ searchParams }: { searchParams: Q }) {
  const [me, q] = await Promise.all([requireStaff(), searchParams])
  const r = await door<{ rows: A[] }>("staff_read", "approvals", {})
  const money_ = ["admin", "finance"].includes(me.role)
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Approvals and refunds</h1>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/60">Check the address with the client before sending. A crypto transfer cannot be called back.</p>
    <Card>{r.rows.length ? <Table head={["Asked", "Project", "Client", "Refund", "Send to", "Reason", "Asked by", "Status", ""]} ids={r.rows.map((a) => a.id)} rows={r.rows.map((a) => [when(a.created_at),
      <Link key="p" href={`/staff/projects/${a.project_id}`} className="underline">{a.number}</Link>, a.client_name, `${money(a.amount_cents, a.currency)} in ${a.coin}`,
      <span key="t" className="break-all"><CopyText value={a.to_address} label="address" /> ({chainName(a.chain)})</span>, <span key="r">{a.reason}{refundLine(a) ? <span className="block text-amber-300">{refundLine(a)}</span> : null}</span>, a.asked_by,
      <Badge key="s" tone={a.status === "waiting" || a.status === "approved" ? "hot" : a.status === "done" ? "ok" : "muted"}>{a.status === "approved" ? "approved, to send" : a.status === "done" ? "sent" : a.status}{a.decided_by ? `, ${a.decided_by}` : ""}</Badge>,
      a.status === "waiting" && me.role === "admin" ? (a.mine ? <span key="m" className="text-white/50">Another Admin decides</span> : <div key="d" className="flex gap-2">
        <Do name="refund_decide" admin back="/staff/approvals" params={{ id: a.id, approve: "true" }}><button data-bm="primary" className={BTN}>Approve</button></Do>
        <Do name="refund_decide" admin back="/staff/approvals" params={{ id: a.id, approve: "false" }}><button data-bm="ghost" className={BTN_QUIET}>Decline</button></Do></div>)
      : a.status === "approved" && money_ ? <Do key="x" name="refund_sent" back="/staff/approvals" params={{ id: a.id }} className="flex flex-wrap gap-2 min-w-64">
          <input name="p.tx_hash" aria-label={`Transaction hash of the refund on ${a.number}`} placeholder="Transaction hash" className={`${INPUT} w-48`} />
          <input name="p.units" aria-label={`${a.coin} amount sent`} placeholder={`${a.coin} sent`} inputMode="decimal" className={`${INPUT} w-28`} /><button data-bm="ghost" className={BTN_QUIET}>Mark sent</button></Do>
      : a.tx_hash ? (() => { const u = txUrl(a.chain, a.tx_hash!); return <span key="h" className="break-all">{u ? <a href={u} target="_blank" rel="noopener noreferrer" className="underline">{a.tx_hash.slice(0, 14)}...</a> : a.tx_hash}{a.sent_by ? `, ${a.sent_by}` : ""}</span> })() : null])} />
      : <Empty>No refunds asked. A refund is asked for on the project, beside the payment.</Empty>}</Card>
  </>)
}
