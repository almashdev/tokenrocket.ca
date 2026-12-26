import type { Metadata } from "next"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard } from "@almash/kit/seo-viz"
import Link from "next/link"
import { notFound, permanentRedirect } from "next/navigation"
import { linkSection } from "@/features/seo-pages/viz"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { meta, pageGraph } from "@/lib/site-seo"
import { site } from "@/lib/site"
import { CENSUS_SOURCE } from "@/lib/seo-grid/census"
import { chainLabel, placeHub } from "@/lib/seo-grid/hub"
import { RULES_GUIDE } from "@/lib/seo-grid/rules"
import { hubTitle } from "@/lib/seo-grid/text"
import { placeBySlug, placeCtx, placeTwin } from "@/lib/seo-grid/places"
import { seoSitemap } from "@/server/seo-pages"

// A place hub: who lives there, what the official pages we read say, the services TokenRocket plans for teams there and the places in
// and near it. Every place of the shared list has one and every one is offered to search (platform REQ-134); a town the list names twice has
// one, the other address redirects. A rule is stated only for the regions in rules.ts, with its source; elsewhere the page says it is coming.
type Props = { params: Promise<{ place: string }> }
export const dynamic = "force-dynamic"
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const row = placeBySlug((await params).place); if (!row) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  const p = placeCtx(row)
  return meta({ title: hubTitle(p), description: `TokenRocket plans token launches, community growth and crypto marketing for project teams in ${p.label}, online: services, local figures and official pages.`.slice(0, 158), path: `/in/${row.slug}`, rawTitle: true })
}
export default async function PlaceHub({ params }: Props) {
  const { place } = await params, twin = placeTwin(place); if (twin) permanentRedirect(`/in/${twin}`)
  const row = placeBySlug(place); if (!row) notFound()
  const [s, gated] = await Promise.all([site(), seoSitemap().catch(() => [])])
  const h = placeHub(row, s.services, gated.map((r) => r.path), chainLabel), { p } = h
  const trail = [["Home", "/"], ["Places", "/in"], [p.name]] as const
  return (
    <InnerPage title={`Web3 growth services for teams in ${p.label}`} kicker="Places" crumbs={trail.map(([n, x]) => [n, x] as [string, string?])}>
      <JsonLd json={pageGraph({ path: `/in/${row.slug}`, trail: trail as never })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">{h.intro}</p>
      <VizBoard sections={[
        ...(h.stats.length ? [{ id: "at-a-glance", heading: `${p.name} in numbers`, icon: "pin", paras: [h.where, h.census].filter((x): x is string => !!x), stats: h.stats.map(([label, value]) => ({ value, label })) }] : []),
        { id: "rules", heading: h.rules.reviewed ? "What official pages say" : "Local rules", icon: "shield", paras: [h.rules.paragraph], links: [{ href: RULES_GUIDE, label: "Crypto marketing rules by region" }, ...h.sources] },
        linkSection("services", `Services for teams in ${p.say}`, h.services, "wrench"),
        ...(h.coins.length ? [linkSection("coins", "By coin", h.coins, "coin")] : []),
        ...(h.cities.length ? [linkSection("cities", `Largest cities in ${p.say}`, h.cities, "pin")] : []),
        ...(h.kids.length ? [linkSection("inside", row.feature === "country" ? `Regions of ${p.say}` : `Places in ${p.say}`, h.kids, "pin")] : []),
        ...(h.near.length ? [linkSection("near", `Near ${p.say}`, h.near)] : [])]} />
      {p.parent && <p className="text-sm font-mono text-white/60">Part of <Link href={`/in/${p.parent.slug}`} className="underline">{p.parent.name}</Link>.</p>}
      <p className="text-xs text-white/60 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0){h.neighbourhood ? <>, <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> (ODbL)</> : null}{h.census ? <>, <a href={CENSUS_SOURCE.url} className="underline">{CENSUS_SOURCE.label}</a> (Open Licence)</> : null}.</p>
    </InnerPage>
  )
}
