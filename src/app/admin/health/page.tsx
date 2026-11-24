import { BTN_QUIET, Card, Do, Empty, Notice, Table, Tile, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { SCHEMA_MARKER } from "@/lib/schema-marker"
import { door } from "@/server/staff-session"

interface H { client_errors: Array<{ path: string; message: string; hits: number; last_at: string }>; bug_reports: Array<{ id: string; path: string | null; body: string; status: string; at: string; by: string | null }>; outbox_queued: number; outbox_failed: number; email_jobs_pending: number; gsc: { site_url?: string } | null; schema: number }
export default async function Health({ searchParams }: { searchParams: Q }) {
  const h = await door<H>("admin_read", "health")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Site health</h1>
    <Notice q={await searchParams} />
    <div className="grid grid-cols-2 max-[22.5rem]:grid-cols-1 lg:grid-cols-4 gap-3"><Tile label="Site schema / database schema" value={`${SCHEMA_MARKER} / ${String(h.schema).padStart(4, "0")}`} /><Tile label="Emails queued" value={h.outbox_queued + h.email_jobs_pending} href="/admin/emails" /><Tile label="Emails failed" value={h.outbox_failed} href="/admin/emails" /><Tile label="Search Console" value={h.gsc?.site_url ? "Connected" : "Not connected"} /></div>
    <Card title="Problem reports from staff">{h.bug_reports.length ? <Table head={["When", "Who", "Report", ""]} rows={h.bug_reports.map((b) => [when(b.at), b.by, b.body, b.status === "open" ? <Do key="d" admin name="bug_done" back="/admin/health" params={{ id: b.id }}><button className={BTN_QUIET}>Done</button></Do> : "done"])} /> : <Empty>No reports.</Empty>}</Card>
    <Card title="Browser errors on public pages">{h.client_errors.length ? <Table head={["Last seen", "Page", "Error", "Times"]} rows={h.client_errors.map((c) => [when(c.last_at), c.path, c.message, c.hits])} /> : <Empty>No browser errors recorded.</Empty>}</Card>
  </>)
}
