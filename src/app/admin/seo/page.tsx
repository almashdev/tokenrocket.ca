import { coverageShares, emptyBuckets, rewriteReasonText, type Bucket } from "@almash/kit/seo"
import { BTN, BTN_QUIET, Badge, Card, Do, Empty, Notice, Table, Tile, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { env } from "@/lib/env"
import { door } from "@/server/staff-session"

export const metadata = { title: "SEO" }

interface Seo {
  link: { status: string; account_email: string | null; property: string | null; last_sync_at: string | null; last_error: string | null; window_start: string | null; window_end: string | null; clicks: number; impressions: number; ctr: number | null; position: number | null; sitemap_path: string | null; sitemap_at: string | null; sitemap_error: string | null }
  pages: Array<{ path: string; clicks: number; impressions: number; ctr: number | null; position: number | null }>
  queries: Array<{ query: string; clicks: number; impressions: number }>
  striking: Array<{ id: number; path: string; reason: string; impressions: number; position: number | null; ctr: number | null; queries: Array<{ query: string }>; queued_at: string }>
  coverage: Partial<Record<Bucket, number>>; wanted: number
  not_indexed: Array<{ path: string; state: string; inspected_at: string }>
  runs: Array<{ at: string; ok: boolean; pages: number; inspected: number; note: string | null }>
  indexnow: { key_set: boolean; waiting: number; sent: number; failed: number; last_sent: string | null }; scope: string
}
const pct = (v: number | null) => (v === null || v === undefined ? "" : `${(Number(v) * 100).toFixed(1)}%`)
const pos = (v: number | null) => (v === null || v === undefined ? "" : Number(v).toFixed(1))
// Search Console, index coverage, the pages worth writing again and IndexNow, on one screen. Admin only.
export default async function SeoAdmin({ searchParams }: { searchParams: Q }) {
  const d = await door<Seo>("admin_read", "seo")
  const g = d.link, connected = g.status !== "not_connected"
  const b = { ...emptyBuckets(), ...d.coverage }, share = coverageShares(b)
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">SEO</h1>
    <Notice q={await searchParams} />
    <Card title="Google Search Console" action={connected
      ? <div className="flex gap-2"><Do admin name="gsc_sync_now" back="/admin/seo"><button data-bm="ghost" className={BTN_QUIET}>Sync on the next tick</button></Do><Do admin name="gsc_disconnect" back="/admin/seo"><button data-bm="ghost" className={BTN_QUIET}>Disconnect</button></Do></div>
      : <form method="post" action="/admin/seo/connect"><button data-bm="primary" className={BTN}>Connect Search Console</button></form>}>
      {connected
        ? <p className="text-sm font-mono text-white/70"><Badge tone={g.status === "connected" ? "ok" : "hot"}>{g.status === "connected" ? "connected" : "needs reconnecting"}</Badge> {g.account_email}{g.property ? `, property ${g.property}` : ""}. {g.last_sync_at ? `Last sync ${when(g.last_sync_at)}` : "The first sync runs within the hour."} {g.sitemap_at ? `Sitemap submitted ${when(g.sitemap_at)}` : g.sitemap_error ? `Sitemap not accepted: ${g.sitemap_error}` : ""}{env.dataMode === "fake" ? " These are test fixtures, not real figures." : ""}</p>
        : <p className="text-sm font-mono text-white/70">Not connected. Connect with the Google account that owns the Search Console property for this domain. Once a day the site then reads the last 28 days of searches, submits the sitemap and checks which pages Google has indexed.{env.googleKeys || env.dataMode === "fake" ? "" : " The Google app keys are not on the server yet (owner steps)."}</p>}
      {g.last_error && <p role="alert" className="text-sm font-mono text-amber-300">{g.last_error}</p>}
    </Card>
    <div className="grid grid-cols-2 max-[22.5rem]:grid-cols-1 lg:grid-cols-4 gap-3">
      <Tile label={g.window_start ? `Clicks, ${g.window_start} to ${g.window_end}` : "Clicks (28 days)"} value={connected && g.last_sync_at ? g.clicks : "n/a"} />
      <Tile label="Times shown in search" value={connected && g.last_sync_at ? g.impressions : "n/a"} />
      <Tile label="Average position" value={connected && g.last_sync_at ? pos(g.position) : "n/a"} />
      <Tile label={`Indexed, of ${share.inspected} checked (${d.wanted} pages wanted)`} value={share.inspected ? b.indexed : "n/a"} />
    </div>
    <Card title="Index coverage">
      {share.inspected ? <Table head={["Indexed", "Crawled, not indexed", "Discovered, not indexed", "Unknown to Google", "Other"]} rows={[[b.indexed, b.crawled, b.discovered, b.unknown, b.other]]} /> : <Empty>No page has been checked yet. Checks start with the first sync, a few pages a day.</Empty>}
      {d.not_indexed.length > 0 && <Table head={["Not indexed yet", "What Google says", "Checked"]} rows={d.not_indexed.map((x) => [x.path, x.state, when(x.inspected_at)])} />}
    </Card>
    <Card title="Pages worth writing again">
      {d.striking.length ? <Table head={["Page", "Why", "Shown", "Position", "Top searches", ""]} rows={d.striking.map((x) => [x.path, rewriteReasonText(x.reason), x.impressions, pos(x.position), x.queries.slice(0, 3).map((q) => q.query).join(", "),
        <div key="a" className="flex gap-2"><Do admin name="rewrite_done" back="/admin/seo" params={{ id: String(x.id), status: "written" }}><button data-bm="ghost" className={BTN_QUIET}>Written</button></Do><Do admin name="rewrite_done" back="/admin/seo" params={{ id: String(x.id), status: "dropped" }}><button data-bm="ghost" className={BTN_QUIET}>Drop</button></Do></div>])} />
        : <Empty>{connected && g.last_sync_at ? "No page is close to the first results or shown often with few clicks." : "This list fills from Search Console once it is connected and has data."}</Empty>}
    </Card>
    <Card title="Top pages in search">{d.pages.length ? <Table head={["Page", "Clicks", "Shown", "Click rate", "Position"]} rows={d.pages.map((x) => [x.path, x.clicks, x.impressions, pct(x.ctr), pos(x.position)])} /> : <Empty>No search figures yet.</Empty>}</Card>
    <Card title="Top searches">{d.queries.length ? <Table head={["Search", "Clicks", "Shown"]} rows={d.queries.map((x) => [x.query, x.clicks, x.impressions])} /> : <Empty>No search figures yet.</Empty>}</Card>
    <Card title="IndexNow and scope">
      <p className="text-sm font-mono text-white/70">{d.indexnow.key_set ? `IndexNow is on: ${d.indexnow.waiting} waiting, ${d.indexnow.sent} sent${d.indexnow.failed ? `, ${d.indexnow.failed} gave up after five tries` : ""}${d.indexnow.last_sent ? `, last sent ${when(d.indexnow.last_sent)}` : ""}.` : "IndexNow is off until a key is typed in Settings, Search engines."} Search scope is {d.scope || "core"}.</p>
    </Card>
    <Card title="Sync history">{d.runs.length ? <Table head={["When", "Result", "Pages read", "Pages checked", "Note"]} rows={d.runs.map((x) => [when(x.at), x.ok ? "Synced" : "Failed", x.pages, x.inspected, x.note])} /> : <Empty>No sync has run yet.</Empty>}</Card>
  </>)
}
