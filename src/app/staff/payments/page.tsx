import Link from "next/link"
import { Badge, BTN_QUIET, Card, Empty, Table, Tile, when } from "@/features/portal/ui"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

interface Pay { rows: Array<{ id: string; created_at: string; reference: string; kind: string; method: string; status: string; amount_cents: number; refunded_cents: number; currency: string; card_last4: string | null; disputed: boolean; project_id: string | null; client_name: string | null; note: string | null }>
  open: Array<{ id: string; number: string; label: string; project_id: string; client_name: string; total_cents: number; paid_cents: number; currency: string; due_on: string; overdue: boolean; chase_count: number }>
  unlinked: Array<{ intent_id: string; amount_cents: number; currency: string; status: string; description: string | null }>; disputes: Array<{ id: string; status: string; amount_cents: number; reason: string | null; evidence_due_at: string | null; reference: string | null }>
  totals: Record<string, number> | null }

// Finance and Admin: every payment, the open invoices, disputes, and processor payments the site does not know.
export default async function Payments() {
  const p = await door<Pay>("staff_read", "payments", { limit: 200 })
  return (<>
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">Payments</h1><a href="/staff/payments/export" className={BTN_QUIET}>Download payments (CSV)</a></div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {Object.entries(p.totals ?? {}).map(([cur, cents]) => <Tile key={cur} label={`Taken this month, ${cur.toUpperCase()}`} value={money(cents, cur)} />)}
      <Tile label="Invoices open" value={p.open.length} /><Tile label="Overdue" value={p.open.filter((i) => i.overdue).length} />
    </div>
    <Card title="Open invoices">{p.open.length ? <Table head={["Invoice", "Client", "For", "Due", "Still due", "Reminders"]} rows={p.open.map((i) => [<Link key="n" href={`/staff/projects/${i.project_id}`} className="underline">{i.number}</Link>, i.client_name, i.label,
      <span key="d">{i.due_on}{i.overdue && <> <Badge tone="hot">overdue</Badge></>}</span>, money(i.total_cents - i.paid_cents, i.currency), String(i.chase_count)])} /> : <Empty>Every invoice is paid.</Empty>}</Card>
    {p.disputes.length > 0 && <Card title="Disputes"><Table head={["Payment", "Status", "Amount", "Reason", "Evidence due"]} rows={p.disputes.map((d) => [d.reference ?? d.id, d.status, String(d.amount_cents / 100), d.reason ?? "", when(d.evidence_due_at)])} /></Card>}
    {p.unlinked.length > 0 && <Card title="Card payments with no invoice"><p className="text-sm font-mono text-white/60">Taken in the payment provider outside this site. Match each to an invoice by recording it on the invoice, then mark it there.</p>
      <Table head={["Processor id", "Amount", "Status", "Description"]} rows={p.unlinked.map((u) => [u.intent_id, money(u.amount_cents, u.currency), u.status, u.description ?? ""])} /></Card>}
    <Card title="Payments">{p.rows.length ? <Table head={["When", "Invoice", "Client", "Kind", "Amount", "Refunded", "Status"]} rows={p.rows.map((y) => [when(y.created_at), y.project_id ? <Link key="r" href={`/staff/projects/${y.project_id}`} className="underline">{y.reference}</Link> : y.reference,
      y.client_name ?? "", y.kind === "manual" ? y.method : y.kind === "charge" ? `card ${y.card_last4 ?? ""}` : y.kind, money(y.amount_cents, y.currency), y.refunded_cents ? money(y.refunded_cents, y.currency) : "", `${y.status}${y.disputed ? ", disputed" : ""}`])} /> : <Empty>No payments yet.</Empty>}</Card>
  </>)
}
