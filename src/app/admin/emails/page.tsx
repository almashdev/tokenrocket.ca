import { Badge, Card, Empty, FindIn, Table, matches, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Emails" }

interface O { id: string; code: string | null; to: string; subject: string; category: string; status: string; attempts: number; provider: string | null; last_error: string | null; created_at: string; sent_at: string | null }
export default async function Emails({ searchParams }: { searchParams: Q }) {
  const { q } = await searchParams
  const r = await door<{ rows: O[]; suppressed: number }>("admin_read", "outbox", { limit: 100 })
  const rows = r.rows.filter((o) => matches(q, (o.code ?? "").replace(/_/g, " "), o.subject, o.to, o.status))
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Emails</h1>
    <FindIn action="/admin/emails" q={q} label="Address, email or status" />
    <Card title="Outbox"><p className="text-sm font-mono text-white/60">{r.suppressed} suppressed addresses (bounces, complaints, unsubscribes).</p>
      {rows.length ? <Table list={{ find: false }} head={["Queued", "Email", "To", "Status", "Sender", "Tries", "Problem"]} rows={rows.map((o) => [when(o.created_at), <span key="s">{(o.code ?? "").replace(/_/g, " ")}<span className="block text-white/50">{o.subject}</span></span>, o.to, <Badge key="b" tone={o.status === "sent" ? "ok" : o.status === "failed" ? "hot" : "muted"}>{o.status}</Badge>, o.provider, o.attempts, o.last_error])} /> : <Empty>{q ? "No email matches." : "No email has been queued yet."}</Empty>}</Card>
  </>)
}
