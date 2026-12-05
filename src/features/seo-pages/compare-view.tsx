import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { faq } from "@almash/kit/seo"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { meta, pageGraph } from "@/lib/site-seo"
import { seoPage } from "@/server/seo-pages"
import { USE_CASES, useBySlug } from "@/lib/seo-grid/dims"
import { modPath, parseCompare, parseMods } from "@/lib/seo-grid/grid"
import { isCore, nearby, placeBySlug, placeCtx } from "@/lib/seo-grid/places"
import { compareText, unsafe, type Compared } from "@/lib/seo-grid/text"
import type { SeoPage } from "./types"

// Comparison pages (REQ-071): /compare/<kind>/... with an optional use case and place. Every figure on one is the figure of the
// base pages it compares, with their sources; a comparison is indexable only when both sides pass the gate.
async function side(family: "tr1", service: string, chain: string): Promise<SeoPage | null> { const d = await seoPage(family, service, chain); return d && !("redirect" in d) ? d : null }
async function build(slug: string[]) {
  const c = parseCompare(slug); if (!c) return null
  const m = parseMods(c.rest, { stages: false }); if (!m) return null
  const row = m.place ? placeBySlug(m.place) : null; if (m.place && !row) return null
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
  const x = await build(slug)
  if (!x) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: x.text.title, description: x.text.description, path: x.path, noindex: !x.indexable })
}
export async function CompareView({ slug }: { slug: string[] }) {
  const x = await build(slug); if (!x) notFound()
  const { text, place, use, path } = x
  const trail = [["Home", "/"], ["Services", "/services"], ["Compare"], [text.h1]] as const
  const near = place ? nearby(placeBySlug(place.slug)!, 6) : []
  const stem = x.c.base
  return (
    <InnerPage title={text.h1} kicker="Compare" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path, trail: trail as never, nodes: [text.faq.length ? faq(text.faq.map((q) => ({ question: q.q, answer: q.a }))) : null] })} />
      {x.safe.filter((b) => b.id === "intro").map((b) => <div key={b.id} className="space-y-3">{b.paragraphs.map((p, i) => <p key={i} className="text-lg text-white/80 font-mono leading-relaxed">{p}</p>)}</div>)}
      <div className="overflow-x-auto rounded-xl border border-white/10" tabIndex={0} role="group" aria-label="Side by side">
        <table className="min-w-full text-sm font-mono">
          <thead><tr><th scope="col" className="text-left px-4 py-2 text-white/60 font-semibold">Item</th><th scope="col" className="text-left px-4 py-2 text-white/60 font-semibold">{text.head[0]}</th><th scope="col" className="text-left px-4 py-2 text-white/60 font-semibold">{text.head[1]}</th></tr></thead>
          <tbody>{text.rows.map(([k, l, r]) => <tr key={k} className="border-t border-white/5"><th scope="row" className="text-left font-normal px-4 py-2 text-white/70">{k}</th><td className="px-4 py-2 text-white">{l}</td><td className="px-4 py-2 text-white">{r}</td></tr>)}</tbody>
        </table>
      </div>
      {x.safe.filter((b) => b.id !== "intro").map((b) => (<section key={b.id} className="space-y-3"><h2 className="text-2xl font-sans font-bold text-white">{b.heading}</h2>{b.paragraphs.map((p, i) => <p key={i} className="text-white/70 font-mono leading-relaxed">{p}</p>)}</section>))}
      {use && <section className="space-y-3"><h2 className="text-2xl font-sans font-bold text-white">For {use.audience}</h2><p className="text-white/70 font-mono leading-relaxed">{use.fit}</p></section>}
      {place && <section className="space-y-3"><h2 className="text-2xl font-sans font-bold text-white">Teams in {place.name}</h2><p className="text-white/70 font-mono leading-relaxed">TokenRocket works online, so a team in {place.label} works with us the same way as any other. Our review of the local rules for {place.name} is coming soon, so this page makes no statement about them.</p></section>}
      <section aria-labelledby="faq" className="space-y-4"><h2 id="faq" className="text-2xl font-sans font-bold text-white">Questions</h2>
        <dl className="space-y-4">{text.faq.map((q) => (<div key={q.q} className="p-4 rounded-xl bg-white/[0.02] border border-white/5"><dt className="font-sans font-semibold text-white">{q.q}</dt><dd className="text-sm text-white/60 font-mono mt-2 leading-relaxed">{q.a}</dd></div>))}</dl></section>
      <section className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Related</h2>
        <ul className="flex flex-wrap gap-3">
          {[x.a, ...(x.b ? [x.b] : [])].map((p) => <li key={p.path}><Link href={p.path} className="inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:text-white">{p.service.title} on {p.chain.name}</Link></li>)}
          {!use && USE_CASES.map((u) => <li key={u.slug}><Link href={`${stem}${modPath({ stage: null, use: u.slug, place: x.m.place })}`} className="inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:text-white">For {u.audience}</Link></li>)}
          {near.map((q) => <li key={q.slug}><Link href={`${stem}${modPath({ stage: null, use: x.m.use, place: q.slug })}`} className="inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:text-white">{q.name}</Link></li>)}
        </ul></section>
      {place && <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0).</p>}
    </InnerPage>
  )
}
