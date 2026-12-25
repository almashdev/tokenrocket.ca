import Link from "next/link"
import "@almash/kit/lens/lens.css"
import { LensPanel } from "@almash/kit/lens"
import { Badge, Card, Empty, Table, when } from "@/features/portal/ui"
import type { MapRow } from "@/features/visitors/countries"
import { VisitorMap } from "@/features/visitors/map"
import { door, requireStaff } from "@/server/staff-session"

export const metadata = { title: "Visitors" }

interface V { sid: string; first_at: string; last_at: string; landing: string | null; last_path: string | null; referrer: string | null; utm: Record<string, string>; device: string | null; country: string | null; pages: number; score: number; level: string; lead_id: string | null; live: boolean }
// Live visitors with their source and intent. First-party data only; no names until a visitor sends a form.
export default async function Visitors() {
  const [r, m, me] = await Promise.all([door<{ rows: V[] }>("staff_read", "visitors", { limit: 100 }), door<{ rows: MapRow[]; unknown: number }>("staff_read", "visitors_map"), requireStaff()])
  const live = r.rows.filter((v) => v.live)
  const row = (v: V) => [v.live ? <Badge key="l" tone="ok">live</Badge> : when(v.last_at), v.utm?.source ?? v.referrer ?? "direct", v.landing, v.last_path, v.pages, [v.device, v.country].filter(Boolean).join(" "),
    <Badge key="i" tone={v.level === "hot" ? "hot" : v.level === "warm" ? "warm" : "muted"}>{v.level} {v.score}</Badge>, v.lead_id ? <Link key="x" href={`/staff/leads/${v.lead_id}`} className="underline">Lead</Link> : ""]
  const head = ["Seen", "Source", "Landed on", "Last page", "Pages", "Device", "Intent", ""]
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Visitors</h1>
    <Card title={`On the site now (${live.length})`}>{live.length ? <Table head={head} rows={live.map(row)} /> : <Empty>Nobody is on the site right now.</Empty>}</Card>
    <Card title="Live map (worldwide, last 24 hours)"><VisitorMap rows={m.rows} unknown={m.unknown} /></Card>
    <Card title="Recent visits">{r.rows.length ? <Table head={head} rows={r.rows.filter((v) => !v.live).map(row)} /> : <Empty>No visits recorded yet.</Empty>}</Card>
    {me.role === "admin" || me.role === "sales" ? <Card title="Lens: clicks, replays, heat maps and the Watch page"><LensPanel admin={me.role === "admin"} /></Card> : null}
  </>)
}
