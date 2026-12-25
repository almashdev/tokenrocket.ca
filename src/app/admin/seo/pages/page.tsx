import Link from "next/link"
import { BTN, BTN_QUIET, Badge, Card, Do, Empty, INPUT, Notice, Table, Tile, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { env } from "@/lib/env"
import { door } from "@/server/staff-session"

export const metadata = { title: "Search pages" }

interface Fact { key: string; value: unknown; source: string; as_of: string; origin: "feed" | "manual"; fetched_at: string; stale: boolean }
interface Chain { slug: string; name: string; delivers: boolean; delivered_count: number | null; facts: Fact[] }
interface Price { id: number; service: string; chain: string | null; price_from_cents: number; weeks_min: number; weeks_max: number; updated_at: string }
interface Pages {
  chains: Chain[]; services: Array<{ slug: string; title: string }>; prices: Price[]
  pages: Array<{ path: string; indexable: boolean; facts: number; reasons: string[]; changed_at: string }>
  totals: { pages: number; indexable: number }; feed_url: string | null; currency: string; gate: boolean; min_facts: number; max_age_h: number
}
const FACT_LABEL: Record<string, string> = { median_fee_usd: "Median fee (US$, 7 days)", block_time_s: "Block time (seconds)", tvl_usd: "Total value locked (US$)", dex_volume_30d_usd: "DEX volume, 30 days (US$)", top_dexes: "Main exchanges" }
const show = (v: unknown) => (Array.isArray(v) ? v.map((x) => (x as { name?: string }).name ?? "").join(", ") : String(v))
const today = () => new Date().toISOString().slice(0, 10)

// Admin > Search pages: which chains we deliver on, the chain figures (from the feed or typed with a source), our own
// prices, and every programmatic page with the reason it is or is not indexable. Admin only (app.door checks the role).
export default async function SearchPages({ searchParams }: { searchParams: Q }) {
  const d = await door<Pages>("admin_read", "seo_pages")
  const title = (slug: string) => d.services.find((s) => s.slug === slug)?.title ?? slug
  const chainName = (slug: string | null) => (slug ? d.chains.find((c) => c.slug === slug)?.name ?? slug : "Every chain")
  const on = d.chains.filter((c) => c.delivers)
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Search pages</h1>
    <Notice q={await searchParams} />
    <p className="text-sm font-mono text-white/70 max-w-3xl">A page for each service on each chain we deliver on, and its cost page. A page is indexable only when the chain is switched on, its figures are fresh (under {d.max_age_h} hours), our price is entered and the page has at least {d.min_facts} facts of its own. Until then people can open it, search engines are told not to index it, and nothing links to it. The gate and these numbers are in <Link href="/admin/settings?section=seo" className="underline">Settings, Search engines</Link>.</p>
    <div className="grid grid-cols-2 max-[22.5rem]:grid-cols-1 lg:grid-cols-4 gap-3">
      <Tile label="Chains we deliver on" value={on.length} />
      <Tile label="Pages" value={d.totals.pages} />
      <Tile label="Indexable pages" value={d.totals.indexable} />
      <Tile label="Quality gate" value={d.gate ? "On" : "Off"} />
    </div>
    <Card title="Chain data feed">
      <p className="text-sm font-mono text-white/70">{d.feed_url ? `Read every hour from ${d.feed_url}.` : env.dataMode === "fake" ? "Test fixtures are used on this machine (they say so on every page)." : "No feed address is set, so figures are typed below with their source and date. Set the address in Settings, Search engines."}</p>
    </Card>
    <Card title="Chains">
      <Table head={["Chain", "We deliver on it", "Projects delivered", "Figures", ""]} rows={d.chains.map((c) => [c.name,
        c.delivers ? <Badge key="b" tone="ok">on</Badge> : <Badge key="b">off</Badge>,
        c.delivered_count ?? "",
        c.facts.length ? <span key="f">{c.facts.length}{c.facts.some((f) => f.stale) ? <> <Badge tone="warm">stale</Badge></> : null}</span> : "none",
        <Do key="s" admin name="seo_chain_save" back="/admin/seo/pages" params={{ slug: c.slug }} className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-mono text-white/50 flex items-center gap-2"><input type="checkbox" role="switch" className="switch" name="p.delivers" defaultChecked={c.delivers} /> Delivers</label>
          <label className="text-xs font-mono text-white/50">Delivered<input name="p.delivered_count" inputMode="numeric" pattern="[0-9]*" defaultValue={c.delivered_count ?? ""} aria-label={`Projects delivered on ${c.name}`} className={`${INPUT} w-24`} /></label>
          <button data-bm="ghost" className={BTN_QUIET}>Save {c.name}</button>
        </Do>])} />
      <p className="text-xs font-mono text-white/40">Switch a chain on only when we really deliver on it. Projects delivered is the number on our own records; leave it empty rather than estimate.</p>
    </Card>
    <Card title="Chain figures">
      {on.length === 0 ? <Empty>Switch a chain on first.</Empty> : <>
        <Table head={["Chain", "Figure", "Value", "Source", "Date", "From", "Updated"]} rows={on.flatMap((c) => c.facts.map((f) => [c.name, FACT_LABEL[f.key] ?? f.key, show(f.value), f.source, f.as_of, f.origin === "feed" ? "Feed" : "Typed",
          <span key="u">{when(f.fetched_at)}{f.stale ? <> <Badge tone="warm">stale</Badge></> : null}</span>]))} />
        <Do admin name="seo_fact_save" back="/admin/seo/pages" className="grid md:grid-cols-[1fr_1fr_1fr_1.5fr_1fr_auto] gap-3 items-end">
          <label className="text-xs font-mono text-white/50">Chain<select name="p.chain" required className={INPUT}>{on.map((c) => <option key={c.slug} value={c.slug} className="bg-gray-900">{c.name}</option>)}</select></label>
          <label className="text-xs font-mono text-white/50">Figure<select name="p.key" required className={INPUT}>{Object.entries(FACT_LABEL).filter(([k]) => k !== "top_dexes").map(([k, v]) => <option key={k} value={k} className="bg-gray-900">{v}</option>)}</select></label>
          <label className="text-xs font-mono text-white/50">Value<input name="p.value" required inputMode="decimal" pattern="[0-9]+(\.[0-9]+)?" className={INPUT} /></label>
          <label className="text-xs font-mono text-white/50">Source<input name="p.source" required minLength={3} maxLength={120} placeholder="Who measured it" className={INPUT} /></label>
          <label className="text-xs font-mono text-white/50">Date it describes<input name="p.as_of" type="date" required max={today()} defaultValue={today()} className={INPUT} /></label>
          <button data-bm="primary" className={BTN}>Save figure</button>
        </Do>
        <p className="text-xs font-mono text-white/40">A typed figure ages like feed data: after {d.max_age_h} hours the chain&apos;s pages turn noindex until it is refreshed.</p>
      </>}
    </Card>
    <Card title={`Our prices (${d.currency})`}>
      {d.prices.length ? <Table head={["Service", "Chain", "From", "Weeks", "Updated", ""]} rows={d.prices.map((p) => [title(p.service), chainName(p.chain), Math.round(p.price_from_cents / 100).toLocaleString("en-CA"), p.weeks_min === p.weeks_max ? p.weeks_min : `${p.weeks_min} to ${p.weeks_max}`, when(p.updated_at),
        <Do key="d" admin name="seo_price_delete" back="/admin/seo/pages" params={{ id: String(p.id) }}><button data-bm="ghost" className={BTN_QUIET} aria-label={`Remove the price for ${title(p.service)} on ${chainName(p.chain)}`}>Remove</button></Do>])} />
        : <Empty>No price is entered. Pages show no price until one is, and stay noindex.</Empty>}
      <Do admin name="seo_price_save" back="/admin/seo/pages" className="grid md:grid-cols-[1.5fr_1fr_1fr_0.7fr_0.7fr_auto] gap-3 items-end">
        <label className="text-xs font-mono text-white/50">Service<select name="p.service" required className={INPUT}>{d.services.map((s) => <option key={s.slug} value={s.slug} className="bg-gray-900">{s.title}</option>)}</select></label>
        <label className="text-xs font-mono text-white/50">Chain<select name="p.chain" className={INPUT}><option value="" className="bg-gray-900">Every chain</option>{d.chains.map((c) => <option key={c.slug} value={c.slug} className="bg-gray-900">{c.name}</option>)}</select></label>
        <label className="text-xs font-mono text-white/50">Starting price<input name="p.price_from" required inputMode="numeric" pattern="[0-9]+" className={INPUT} /></label>
        <label className="text-xs font-mono text-white/50">Weeks from<input name="p.weeks_min" required inputMode="numeric" pattern="[0-9]+" className={INPUT} /></label>
        <label className="text-xs font-mono text-white/50">Weeks to<input name="p.weeks_max" required inputMode="numeric" pattern="[0-9]+" className={INPUT} /></label>
        <button data-bm="primary" className={BTN}>Save price</button>
      </Do>
      <p className="text-xs font-mono text-white/40">The price shown is the smallest scope we take on; a price for one chain wins over the price for every chain.</p>
    </Card>
    <Card title={`Pages (${d.totals.indexable} of ${d.totals.pages} indexable)`}>
      {d.pages.length ? <Table head={["Page", "State", "Facts", "Why not indexable", "Changed"]} rows={d.pages.map((p) => [<Link key="l" href={p.path} className="underline">{p.path}</Link>,
        p.indexable ? <Badge key="s" tone="ok">indexable</Badge> : <Badge key="s">noindex</Badge>, p.facts, p.reasons.join(" "), when(p.changed_at)])} />
        : <Empty>No page yet. Pages appear when a chain is switched on.</Empty>}
    </Card>
  </>)
}
