import type { Metadata } from "next"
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
  const chip = "inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:text-white"
  return (
    <InnerPage title={`Web3 growth services for teams in ${p.label}`} kicker="Places" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: `/in/${row.slug}`, trail: trail as never })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">TokenRocket works online, so a project team in {p.label} works with us like a team anywhere: a discovery call, a written plan and reports in your client account.{p.population ? ` ${p.name} has a population of ${p.population.toLocaleString("en-CA")} (GeoNames).` : ""} Our review of the rules that apply in {p.name} is coming soon, so this page makes no statement about them.</p>
      {bases.length > 0 && <section className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Services in {p.name}</h2><ul className="flex flex-wrap gap-3">{bases.slice(0, 60).map((b) => <li key={b}><Link href={`${b}/in/${row.slug}`} className={chip}>{b.replace("/services/", "").replace("/", " on ").replace(/-/g, " ")}</Link></li>)}</ul></section>}
      {kids.length > 0 && <section className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Places in {p.name}</h2><ul className="flex flex-wrap gap-3">{kids.map((q) => <li key={q.slug}><Link href={`/in/${q.slug}`} className={chip}>{q.name}</Link></li>)}</ul></section>}
      {near.length > 0 && <section className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Near {p.name}</h2><ul className="flex flex-wrap gap-3">{near.map((q) => <li key={q.slug}><Link href={`/in/${q.slug}`} className={chip}>{q.name}</Link></li>)}</ul></section>}
      {p.parent && <p className="text-sm font-mono text-white/60">Part of <Link href={`/in/${p.parent.slug}`} className="underline">{p.parent.name}</Link>.</p>}
      <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0){row.feature === "neighbourhood" ? <>, <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> (ODbL)</> : null}.</p>
    </InnerPage>
  )
}
