import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { faq } from "@almash/kit/seo"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard, VizFaq } from "@almash/kit/seo-viz"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { meta, pageGraph } from "@/lib/site-seo"
import { found } from "@/server/found"
import { seoPage } from "@/server/seo-pages"
import { USE_CASES, useBySlug } from "@/lib/seo-grid/dims"
import { modPath, parseCompare, parseMods } from "@/lib/seo-grid/grid"
import { redirectIfRetired } from "@almash/kit/src/seo/removed-pages-next.ts"
import { retiredServiceSlug } from "@/lib/seo-grid/retired"
import { inServiceGrid, isCore, nearby, placeBySlug, placeCtx } from "@/lib/seo-grid/places"
import { comparePlace, compareText, unsafe, type Compared } from "@/lib/seo-grid/text"
import { servicesSection } from "@/features/site/services"
import { site } from "@/lib/site"
import { linkSection, textSection } from "./viz"
import type { SeoPage } from "./types"

// Comparison pages (REQ-071): /compare/<kind>/... with an optional use case and place. Every figure on one is the figure of the
// base pages it compares, with their sources; a comparison is indexable only when both sides pass the gate.
async function side(family: "tr1", service: string, chain: string): Promise<SeoPage | null> { const d = await seoPage(family, service, chain); return d && !("redirect" in d) ? d : null }
export async function comparePage(slug: string[]) {
  const c = parseCompare(slug); if (!c) return null
  const m = parseMods(c.rest, { stages: false }); if (!m) return null
  const row = m.place ? placeBySlug(m.place) : null; if (m.place && (!row || !inServiceGrid(row))) return null
  const place = row ? placeCtx(row) : null, use = useBySlug(m.use)
  const [a, b] = c.kind === "chains" ? [await side("tr1", c.service!, c.a), await side("tr1", c.service!, c.b!)]
    : c.kind === "services" ? [await side("tr1", c.a, c.chain!), await side("tr1", c.b!, c.chain!)]
    : [await side("tr1", c.service!, c.chain!), null]
  if (!a || (c.b && !b)) return null
  const ctx = { stage: null, use, place }
  const text: Compared = compareText(c.kind, a, b, ctx)
  const path = `${c.base}${modPath(m)}`
  const indexable = a.score.indexable && (!b || b.score.indexable) && (!place || isCore(place.slug))
  const safe = text.blocks.map((x) => ({ ...x, paragraphs: x.paragraphs.filter((p) => unsafe([{ ...x, paragraphs: [p] }], []).length === 0) }))
  return { c, m, a, b, place, use, text, path, indexable, safe }
}
export async function compareMetadata(slug: string[]): Promise<Metadata> {
  const x = await comparePage(slug)
  if (!x) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: x.text.title, description: x.text.description, path: x.path, noindex: !x.indexable && !(await found.has(x.path)) })
}
export async function CompareView({ slug }: { slug: string[] }) {
  const x = await comparePage(slug); if (!x) { redirectIfRetired(`/compare/${slug.join("/")}`, retiredServiceSlug); notFound() }
  const { text, place, use, path } = x, s = await site()
  const trail = [["Home", "/"], ["Services", "/services"], ["Compare", "/compare"], [text.h1]] as const
  const near = place ? nearby(placeBySlug(place.slug)!, 16).filter(inServiceGrid).slice(0, 6) : []
  const stem = x.c.base
  return (
    <InnerPage title={text.h1} kicker="Compare" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path, trail: trail as never, nodes: [text.faq.length ? faq(text.faq.map((q) => ({ question: q.q, answer: q.a }))) : null] })} />
      {x.safe.filter((b) => b.id === "intro").map((b) => <div key={b.id} className="space-y-3">{b.paragraphs.map((p, i) => <p key={i} className="text-lg text-white/80 font-mono leading-relaxed">{p}</p>)}</div>)}
      <VizBoard sections={[
        ...[0, 1].map((n) => ({ id: `side-${n}`, heading: text.head[n]!, icon: "gauge", paras: [], table: { head: ["Item", text.head[n]!], rows: text.rows.map((r) => [r[0]!, r[n + 1]!]) } })),
        ...x.safe.filter((b) => b.id !== "intro").map(textSection),
        ...(use ? [{ id: "use", heading: `For ${use.audience}`, icon: "users", paras: [use.fit] }] : []),
        ...(place ? [textSection(comparePlace(place, path))] : []),
        servicesSection(s.services)
      ]} />
      <VizFaq items={text.faq.map((q) => ({ question: q.q, answer: q.a }))} />
      <VizBoard idPrefix="vz-links" sections={[linkSection("related", "Related", [
        ...[x.a, ...(x.b ? [x.b] : [])].map((p) => ({ href: p.path, label: `${p.service.title} on ${p.chain.name}` })),
        ...(!use ? USE_CASES.map((u) => ({ href: `${stem}${modPath({ stage: null, use: u.slug, place: x.m.place })}`, label: `For ${u.audience}` })) : []),
        ...near.map((q) => ({ href: `${stem}${modPath({ stage: null, use: x.m.use, place: q.slug })}`, label: q.name }))])]} />
      {place && <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0).</p>}
    </InnerPage>
  )
}
