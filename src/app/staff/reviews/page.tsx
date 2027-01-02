import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Notice, Table, Tile, TILE_PAIRS, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Reviews" }

interface Rv { admin: boolean; minimum: number; average: string | null; counts: Record<string, number>
  rows: Array<{ id: string; project: string; number: string; client: string; status: string; rating: number | null; body: string | null; show_name: boolean; show_company: boolean; asked_at: string; received_at: string | null }>
  ready: Array<{ project_id: string; number: string; project: string; client: string; delivered_at: string | null }> }

// Reviews of delivered projects: ask the client, read what came back, and (Admin) publish or hide it. Only published reviews can be shown on the site.
export default async function Reviews({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<Rv>("staff_read", "reviews"), searchParams])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Reviews</h1>
    <Notice q={q} />
    <div className={TILE_PAIRS}><Tile label="Average rating" value={r.average ?? "none yet"} /><Tile label="Asked" value={r.counts.asked ?? 0} /><Tile label="To decide" value={r.counts.received ?? 0} /><Tile label="Published" value={r.counts.published ?? 0} /><Tile label="Hidden" value={r.counts.hidden ?? 0} /></div>
    <p className="text-sm font-mono text-white/70">{(r.counts.published ?? 0) >= r.minimum ? "Published reviews show on the site." : `The site shows reviews once ${r.minimum} are published. Now: ${r.counts.published ?? 0}.`}</p>
    <Card title="Ready to ask">
      {r.ready.length ? <Table head={["Project", "Client", "Delivered", ""]} rows={r.ready.map((x) => [`${x.number} ${x.project}`, x.client, x.delivered_at ? when(x.delivered_at) : "", <Do key="a" name="review_ask" back="/staff/reviews" params={{ project_id: x.project_id }}><button data-bm="primary" className={BTN}>Ask for a review</button></Do>])} /> : <Empty>Every delivered project has been asked.</Empty>}
    </Card>
    <Card title="Reviews">
      {r.rows.length ? <Table head={["When", "Project", "Client", "Rating", "Words", "Status", ""]} ids={r.rows.map((x) => x.id)} rows={r.rows.map((x) => [when(x.received_at ?? x.asked_at), `${x.number} ${x.project}`, x.client, x.rating ? `${x.rating} of 5` : "waiting", <span key="b">{x.body}<span className="block text-white/50">{x.show_name && x.show_company ? "First name and company may be shown" : x.show_name ? "First name may be shown" : x.show_company ? "Company may be shown" : x.status === "asked" ? "" : "Shown with no name"}</span></span>,
        <Badge key="s" tone={x.status === "published" ? "ok" : x.status === "received" ? "warm" : "muted"}>{x.status}</Badge>,
        r.admin && x.status !== "asked" ? <div key="d" className="flex gap-2">{x.status !== "published" && <Do admin name="review_decide" back="/staff/reviews" params={{ id: x.id, to: "published" }}><button data-bm="primary" className={BTN}>Publish</button></Do>}{x.status !== "hidden" && <Do admin name="review_decide" back="/staff/reviews" params={{ id: x.id, to: "hidden" }}><button data-bm="ghost" className={BTN_QUIET}>Hide</button></Do>}</div> : ""])} /> : <Empty>No review yet.</Empty>}
    </Card>
  </>)
}
