import { Badge, Card, Empty, Table, when } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

interface O { id: string; code: string | null; to: string; subject: string; category: string; status: string; attempts: number; provider: string | null; last_error: string | null; created_at: string; sent_at: string | null }
export default async function Emails() {
  const r = await door<{ rows: O[]; suppressed: number }>("admin_read", "outbox", { limit: 100 })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Emails</h1>
    <Card title="Outbox"><p className="text-sm font-mono text-white/60">{r.suppressed} suppressed addresses (bounces, complaints, unsubscribes).</p>
      {r.rows.length ? <Table head={["Queued", "Email", "To", "Status", "Sender", "Tries", "Problem"]} rows={r.rows.map((o) => [when(o.created_at), <span key="s">{o.code}<span className="block text-white/50">{o.subject}</span></span>, o.to, <Badge key="b" tone={o.status === "sent" ? "ok" : o.status === "failed" ? "hot" : "muted"}>{o.status}</Badge>, o.provider, o.attempts, o.last_error])} /> : <Empty>No email has been queued yet.</Empty>}</Card>
  </>)
}
