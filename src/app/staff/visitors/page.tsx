import Link from "next/link"
import "@almash/kit/lens/lens.css"
import "@almash/kit/live-map/live-map.css"
import { LensPanel } from "@almash/kit/lens"
import { LiveMap } from "@almash/kit/live-map/LiveMap"
import { WORLD } from "@almash/kit/live-map"
import { Badge, Card, Empty, Table, when } from "@/features/portal/ui"
import { settled } from "@/lib/settle"
import { liveMap } from "@/server/live-map"
import { door, requireStaff } from "@/server/staff-session"

export const metadata = { title: "Visitors" }

interface V { sid: string; first_at: string; last_at: string; landing: string | null; last_path: string | null; referrer: string | null; utm: Record<string, string>; device: string | null; country: string | null; pages: number; score: number; level: string; lead_id: string | null; live: boolean }
// The live map, then each visit with its source and intent. First-party data only; no names until a visitor sends a form.
export default async function Visitors() {
  const me = await requireStaff()
  const [r, map] = await Promise.all([door<{ rows: V[] }>("staff_read", "visitors", { limit: 100 }), settled(liveMap.read(me), "live map")])
  const rows = [...r.rows].sort((a, b) => Number(b.live) - Number(a.live))
  const row = (v: V) => [v.live ? <Badge key="l" tone="ok">live</Badge> : when(v.last_at), v.utm?.source ?? v.referrer ?? "direct", v.landing, v.last_path, v.pages, [v.device, v.country].filter(Boolean).join(" "),
    <Badge key="i" tone={v.level === "hot" ? "hot" : v.level === "warm" ? "warm" : "muted"}>{v.level} {v.score}</Badge>, v.lead_id ? <Link key="x" href={`/staff/leads/${v.lead_id}`} className="underline">Lead</Link> : ""]
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Visitors</h1>
    {me.role === "admin" || me.role === "sales" ? <LiveMap endpoint="/api/staff/live-map" initial={map.value} home={WORLD} homeCountry="" words={{ order: "Project", leads: "Leads and projects" }} /> : null}
    <Card title="Visits">{rows.length ? <Table head={["Seen", "Source", "Landed on", "Last page", "Pages", "Device", "Intent", ""]} rows={rows.map(row)} /> : <Empty>No visits recorded yet.</Empty>}</Card>
    {me.role === "admin" || me.role === "sales" ? <Card title="Lens: clicks, replays, heat maps and the Watch page"><LensPanel admin={me.role === "admin"} /></Card> : null}
  </>)
}
