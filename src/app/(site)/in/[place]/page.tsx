import type { Metadata } from "next"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard } from "@almash/kit/seo-viz"
import Link from "next/link"
import { notFound } from "next/navigation"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { meta, pageGraph } from "@/lib/site-seo"
import { hubTitle } from "@/lib/seo-grid/text"
import { childrenOf, isCore, nearby, placeBySlug, placeCtx } from "@/lib/seo-grid/places"
import { seoSitemap } from "@/server/seo-pages"

// A place hub: the services TokenRocket plans for teams in that place, its places inside and near it. Indexed only for the core
// (countries and cities of a million people or more); every other place is served with noindex, follow. Nothing here states a local rule.
type Props = { params: Promise<{ place: string }> }
export const dynamic = "force-dynamic"
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const row = placeBySlug((await params).place); if (!row) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  const p = placeCtx(row)
  return meta({ title: hubTitle(p), description: `TokenRocket plans token launches, community growth and crypto marketing for project teams in ${p.label}, online. Services by chain, and what is coming soon.`.slice(0, 158), path: `/in/${row.slug}`, noindex: !isCore(row.slug) })
}
export default async function PlaceHub({ params }: Props) {
  const row = placeBySlug((await params).place); if (!row) notFound()
  const p = placeCtx(row), kids = childrenOf(row, 30), near = nearby(row, 8)
  const bases = (await seoSitemap().catch(() => [])).filter((r) => r.path.startsWith("/services/")).map((r) => r.path)
  const trail = [["Home", "/"], ["Places", "/in"], [p.name]] as const
  return (
    <InnerPage title={`Web3 growth services for teams in ${p.label}`} kicker="Places" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: `/in/${row.slug}`, trail: trail as never })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">TokenRocket works online, so a project team in {p.label} works with us like a team anywhere: a discovery call, a written plan and reports in your client account.{p.population ? ` ${p.name} has a population of ${p.population.toLocaleString("en-CA")} (GeoNames).` : ""} Our review of the rules that apply in {p.name} is coming soon, so this page makes no statement about them.</p>
      <VizBoard sections={[
        { id: "at-a-glance", heading: `${p.name} in numbers`, icon: "pin", paras: [], stats: [
          ...(p.population ? [{ value: p.population.toLocaleString("en-CA"), label: "Population (GeoNames)" }] : []),
          ...(bases.length ? [{ value: String(bases.length), label: "Services we plan here" }] : []),
          ...(kids.length ? [{ value: String(kids.length), label: `Places in ${p.name} listed` }] : []),
          ...(near.length ? [{ value: String(near.length), label: "Places nearby listed" }] : [])] },
        ...(bases.length > 0 ? [{ id: "services", heading: `Services in ${p.name}`, icon: "wrench", paras: [], links: bases.slice(0, 60).map((b) => ({ href: `${b}/in/${row.slug}`, label: b.replace("/services/", "").replace("/", " on ").replace(/-/g, " ") })) }] : []),
        ...(kids.length > 0 ? [{ id: "inside", heading: `Places in ${p.name}`, icon: "pin", paras: [], links: kids.map((q) => ({ href: `/in/${q.slug}`, label: q.name })) }] : []),
        ...(near.length > 0 ? [{ id: "near", heading: `Near ${p.name}`, icon: "route", paras: [], links: near.map((q) => ({ href: `/in/${q.slug}`, label: q.name })) }] : [])]} />
      {p.parent && <p className="text-sm font-mono text-white/60">Part of <Link href={`/in/${p.parent.slug}`} className="underline">{p.parent.name}</Link>.</p>}
      <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0){row.feature === "neighbourhood" ? <>, <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> (ODbL)</> : null}.</p>
    </InnerPage>
  )
}
