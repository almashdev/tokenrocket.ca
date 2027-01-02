import { sourceName } from "@/lib/source-words";
import { Card, Empty, Notice, Table } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { waitWords } from "@/features/portal/wait"
import { longDate } from "@/lib/dates"
import { money } from "@/lib/money"
import { dateWords } from "@/lib/dates"
import { door } from "@/server/staff-session"

export const metadata = { title: "Reports" }

interface Rep { weeks: Array<{ week: string; leads: number; won: number; proposals_sent: number; proposals_accepted: number; median_reply_min: number | null }>
  sources: Array<{ source: string; leads: number; won: number }>; money: Array<{ month: string; currency: string; cents: number }> }
// Twelve weeks of the funnel, where leads come from, and the months of money received (Admin and Finance see the money).
export default async function Reports({ searchParams }: { searchParams: Q }) {
  const r = await door<Rep>("staff_read", "reports")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Reports</h1>
    <Notice q={await searchParams} />
    <Card title="Funnel by week">
      <Table figures list={{ tools: false }} head={["Week of", "New leads", "Won", "Proposals sent", "Proposals accepted", "Median first reply"]} rows={r.weeks.map((w) => [longDate(w.week), w.leads, w.won, w.proposals_sent, w.proposals_accepted, w.median_reply_min === null ? "no replies" : waitWords(w.median_reply_min)])} />
    </Card>
    <Card title="Where leads came from (90 days)">{r.sources.length ? <Table figures list={{ tools: false }} head={["Source", "Leads", "Won"]} rows={r.sources.map((s) => [sourceName(s.source), s.leads, s.won])} /> : <Empty>No leads in the last 90 days.</Empty>}</Card>
    {r.money.length > 0 && <Card title="Money received by month (after refunds)"><Table figures list={{ tools: false }} head={["Month", "Currency", "Received"]} rows={r.money.map((m) => [dateWords(m.month), m.currency.toUpperCase(), money(m.cents, m.currency)])} /></Card>}
  </>)
}
