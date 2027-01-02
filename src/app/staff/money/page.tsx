import Link from "next/link"
import { Card, Empty, Notice, Table, TILE_GRID, Tile } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Money" }

interface Money { aging: Array<{ currency: string; bucket: string; count: number; cents: number }>; received: Array<{ currency: string; month_cents: number | null; year_cents: number | null }>
  refunds_waiting: number; refunds_approved: number; transfers_to_match: number; open_invoices: number; overdue_invoices: number; last_close: string | null }
// The money picture in one place: what is owed and how late, what came in, and what waits on a decision. Detail lives on Payments and Accounting.
export default async function MoneyDesk({ searchParams }: { searchParams: Q }) {
  const r = await door<Money>("staff_read", "money")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Money</h1>
    <Notice q={await searchParams} />
    <div className={TILE_GRID}>
      <Tile label="Invoices open" value={r.open_invoices} href="/staff/payments" /><Tile label="Overdue" value={r.overdue_invoices} href="/staff/payments" late />
      <Tile label="Refunds to decide" value={r.refunds_waiting} href="/staff/approvals" /><Tile label="Refunds to send" value={r.refunds_approved} href="/staff/approvals" />
      <Tile label="Transfers to match" value={r.transfers_to_match} href="/staff/payments" />
    </div>
    <Card title="Received">{r.received.length ? <Table figures head={["Currency", "This month", "This year"]} rows={r.received.map((x) => [x.currency.toUpperCase(), money(x.month_cents ?? 0, x.currency), money(x.year_cents ?? 0, x.currency)])} /> : <Empty>No payment has come in yet.</Empty>}</Card>
    <Card title="Owed, by age">{r.aging.length ? <Table figures head={["Currency", "Age", "Invoices", "Still owed"]} rows={r.aging.map((a) => [a.currency.toUpperCase(), a.bucket, a.count, money(a.cents, a.currency)])} /> : <Empty>Nothing is owed.</Empty>}</Card>
    <p className="text-sm font-mono text-white/60">Books closed through {r.last_close ?? "no month yet"}. <Link href="/staff/accounting" className="underline">Open Accounting</Link> to close a month and match the ledger to the payments.</p>
  </>)
}
