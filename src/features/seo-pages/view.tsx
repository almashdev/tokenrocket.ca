import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { faq } from "@almash/kit/seo"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { list as settingList, site } from "@/lib/site"
import { meta, pageGraph, serviceNode } from "@/lib/site-seo"
import { found } from "@/server/found"
import { seoPage, seoSitemap } from "@/server/seo-pages"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard, VizFaq } from "@almash/kit/seo-viz"
import { factsSection, linkSection, textSection } from "./viz"
import { servicesSection } from "@/features/site/services"
import { cite, list, money, seconds, usd, weeks } from "./format"
import { inSentence, promises } from "./text"
import type { Family, SeoPage } from "./types"
import { STAGES, USE_CASES, stageBySlug, useBySlug } from "@/lib/seo-grid/dims"
import { compareBases, modPath, type Mods } from "@/lib/seo-grid/grid"
import { redirectIfRetired } from "@almash/kit/src/seo/removed-pages-next.ts"
import { retiredServiceSlug } from "@/lib/seo-grid/retired"
import { inServiceGrid, isCore, nearby, placeBySlug, placeCtx } from "@/lib/seo-grid/places"
import { gridH1, pageBlocks, pageQa, variantTitle, type Ctx } from "@/lib/seo-grid/text"
import { regionSources } from "@/lib/seo-grid/rules"
import { playbookPath, playbooksForService } from "@/features/playbooks"

// One view for every programmatic family. The page is generated on demand from one database read; it is indexable only
// when that read says it passes the quality gate, otherwise it answers for people with noindex and no canonical.
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}.`)
export function seoTitles(d: SeoPage): { h1: string; title: string; description: string } {
  const s = inSentence(d.service.title), C = d.chain.name
  if (d.family === "tr4") return { h1: `Cost of ${s} on ${C}`, title: clip(`${d.service.title} Cost on ${C}`, 46),
    description: clip(`What ${s} costs on ${C}: ${d.price ? `our fee from ${money(d.price.from_cents, d.price.currency)}, ` : ""}${d.facts.median_fee_usd ? `network fees of about ${usd(d.facts.median_fee_usd.value)} a transaction, ` : ""}and what other providers quote separately.`, 158) }
  return { h1: `${d.service.title} on ${C}`, title: clip(`${d.service.title} on ${C}`, 46),
    description: clip(`${d.service.title} for ${C} projects: ${d.chain.token_standard ?? "token"} standards and tools, current network figures with sources${d.price ? `, from ${money(d.price.from_cents, d.price.currency)} over ${weeks(d.price.weeks_min, d.price.weeks_max)}` : ""}.`, 158) }
}
const NO_MODS: Mods = { stage: null, use: null, place: null }
/** The grid context of a variant: its stage, use case and place. Null when the place does not exist (a 404). */
export function gridCtx(m: Mods): Ctx | null {
  const row = m.place ? placeBySlug(m.place) : null
  if (m.place && (!row || !inServiceGrid(row))) return null
  return { stage: stageBySlug(m.stage), use: useBySlug(m.use), place: row ? placeCtx(row) : null }
}
/** What a page is: the base page's titles with the variant's stage, use case and place, its address, and whether it may be indexed.
 *  A variant is indexable only when its base page passes the gate and its place (if any) is in the core (long-tail gate). */
export function gridPage(d: SeoPage, m: Mods, c: Ctx) {
  const base = seoTitles(d)
  const path = `${d.path}${modPath(m)}`
  const indexable = d.score.indexable && (!c.place || isCore(c.place.slug))
  return { path, indexable, h1: gridH1(base.h1, c), title: c.stage || c.use || c.place ? variantTitle({ service: d.service.title, chain: d.chain.name, cost: d.family === "tr4" }, c) : base.title, description: clip(c.stage || c.use || c.place ? `${gridH1(base.h1, c)}. ${base.description}` : base.description, 158) }
}
async function load(family: Family, service: string, chain: string, m: Mods): Promise<SeoPage> {
  const d = await seoPage(family, service, chain)
  if (!d) notFound()
  if ("redirect" in d) permanentRedirect(`${d.redirect}${modPath(m)}`)
  return d
}
export async function seoMetadata(family: Family, service: string, chain: string, m: Mods = NO_MODS): Promise<Metadata> {
  const d = await seoPage(family, service, chain), c = gridCtx(m)
  if (!d || "redirect" in d || !c) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  const g = gridPage(d, m, c)
  return meta({ title: g.title, description: g.description, path: g.path, noindex: !g.indexable && !(await found.has(g.path)), modified: d.lastmod })
}

export async function SeoPageView({ family, service, chain, mods = NO_MODS }: { family: Family; service: string; chain: string; mods?: Mods }) {
  const d = await load(family, service, chain, mods)
  const c = gridCtx(mods)
  if (!c) { redirectIfRetired(`${d.path}${modPath(mods)}`, retiredServiceSlug); notFound() }
  const s = await site()
  const g = gridPage(d, mods, c), grid = !!(c.stage || c.use || c.place)
  const t = { ...seoTitles(d), h1: g.h1, title: g.title, description: g.description }
  const blocks = pageBlocks(d, c, g.path)
  const qa = pageQa(d, c), f = d.facts, C = d.chain.name
  // the last check before a page is served: a sentence that promises a price move, a listing or a return is never shown
  const safe = blocks.map((b) => ({ ...b, paragraphs: b.paragraphs.filter((p) => promises(p).length === 0) })).filter((b) => b.paragraphs.length)
  const baseTrail = family === "tr1"
    ? ([["Home", "/"], ["Services", "/services"], [d.service.title, `/services/${d.service.slug}`], [C]] as const)
    : ([["Home", "/"], ["Services", "/services"], [d.service.title, `/services/${d.service.slug}`], [`Cost on ${C}`]] as const)
  const variant = [c.stage ? `${c.stage.name} projects` : "", c.use ? `For ${c.use.audience}` : "", c.place ? c.place.name : ""].filter(Boolean)
  const trail = (grid ? [...baseTrail.slice(0, -1), [baseTrail[baseTrail.length - 1]![0], d.path], ...variant.map((v) => [v] as const)] : baseTrail) as unknown as ReadonlyArray<readonly [string, string?]>
  // comparisons that pass the gate on both sides, linked from the base page only (a variant links back to its base)
  const passing = grid || family !== "tr1" ? [] : (await seoSitemap().catch(() => [])).map((r) => /^\/services\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(r.path)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ service: m[1]!, chain: m[2]! }))
  const compareLinks = compareBases(passing).filter((b) => (b.startsWith("/compare/chains/") && b.endsWith(`/${d.service.slug}`) && b.includes(d.chain.slug)) || (b.startsWith("/compare/services/") && b.endsWith(`/${d.chain.slug}`) && b.includes(d.service.slug)) || b === `/compare/in-house-vs-agency/${d.service.slug}/${d.chain.slug}` || b === `/compare/launchpad-vs-own-launch/${d.chain.slug}`)
  const near = c.place ? nearby(placeBySlug(c.place.slug)!, 16).filter(inServiceGrid).slice(0, 6) : []
  const links: Array<{ title: string; items: Array<{ href: string; label: string }> }> = [
    ...(compareLinks.length ? [{ title: "Compare", items: compareLinks.map((b) => ({ href: b, label: b.split("/").slice(2).join(" ").replace(/-vs-/g, " or ").replace(/-/g, " ") })) }] : []),
    ...(grid ? [] : [{ title: "By project stage", items: STAGES.map((x) => ({ href: `${d.path}${modPath({ ...mods, stage: x.slug })}`, label: `${x.name} projects` })) }]),
    ...(grid ? [] : [{ title: "By kind of project", items: USE_CASES.map((x) => ({ href: `${d.path}${modPath({ ...mods, use: x.slug })}`, label: `For ${x.audience}` })) }]),
    ...(near.length ? [{ title: `Near ${c.place!.say}`, items: near.map((q) => ({ href: `${d.path}${modPath({ ...mods, place: q.slug })}`, label: `${q.name}` })) }] : []),
    ...(c.place ? [{ title: `In ${c.place.say}`, items: [{ href: `/in/${c.place.slug}`, label: `TokenRocket services in ${c.place.say}` }] }] : []),
    ...(c.place && regionSources(c.place.iso).length ? [{ title: "Official pages we read", items: regionSources(c.place.iso) }] : []),
    { title: "Playbooks", items: playbooksForService(d.service.slug).slice(0, 4).map((p) => ({ href: playbookPath(p.slug), label: p.title })) }
  ]
  const rows: Array<[string, string, string]> = [
    ...(d.chain.token_standard ? [["Token standard", d.chain.token_standard, `${C} documentation`] as [string, string, string]] : []),
    ...(d.chain.vm ? [["Runs on", d.chain.vm, `${C} documentation`] as [string, string, string]] : []),
    ...(f.median_fee_usd ? [["Median transaction fee (7 days)", usd(f.median_fee_usd.value), cite(f.median_fee_usd)] as [string, string, string]] : []),
    ...(f.block_time_s ? [["Block time", seconds(f.block_time_s.value), cite(f.block_time_s)] as [string, string, string]] : []),
    ...(f.tvl_usd ? [["Total value locked", usd(f.tvl_usd.value), cite(f.tvl_usd)] as [string, string, string]] : []),
    ...(f.dex_volume_30d_usd ? [["DEX volume (30 days)", usd(f.dex_volume_30d_usd.value), cite(f.dex_volume_30d_usd)] as [string, string, string]] : []),
    ...(f.top_dexes?.value.length ? [["Main exchanges", list(f.top_dexes.value.map((x) => x.name)), cite(f.top_dexes)] as [string, string, string]] : []),
    ...(d.chain.wallets.length ? [["Wallets", list(d.chain.wallets), `${C} documentation`] as [string, string, string]] : []),
    ...(d.chain.explorers.length ? [["Explorers", list(d.chain.explorers), `${C} documentation`] as [string, string, string]] : []),
    ...(d.chain.delivered_count ? [["Projects we delivered here", String(d.chain.delivered_count), "TokenRocket records"] as [string, string, string]] : []),
    ...(d.price ? [["Our price", `from ${money(d.price.from_cents, d.price.currency)}`, "TokenRocket price list"] as [string, string, string], ["Our timeline", weeks(d.price.weeks_min, d.price.weeks_max), "TokenRocket price list"] as [string, string, string]] : [])
  ]
  const chainOption = settingList(s, "form.chains").find((x) => x.toLowerCase() === C.toLowerCase())
  return (
    <InnerPage title={t.h1} kicker={family === "tr4" ? "Cost" : "Service on chain"} crumbs={trail.map(([name, href]) => [name, href] as [string, string?])}>
      <JsonLd json={pageGraph({ path: g.path, trail: trail as never, nodes: [serviceNode({ name: t.h1, path: g.path, description: t.description }), qa.length >= 3 ? faq(qa.map((q) => ({ question: q.q, answer: q.a }))) : null] })} />
      {safe.filter((b) => b.id === "intro").map((b) => <div key={b.id} className="space-y-3">{b.paragraphs.map((p, i) => <p key={i} className={i === 0 ? "text-lg text-white/80 font-mono leading-relaxed" : "text-white/70 font-mono leading-relaxed"}>{p}</p>)}</div>)}
      {d.also_searched.length > 0 && <p className="text-sm text-white/60 font-mono">Also searched as: {d.also_searched.join(", ")}.</p>}
      <VizBoard sections={[factsSection(family === "tr4" ? `What it costs on ${C}` : `${C} facts for this service`, rows, d.price ? [] : [`Our price for this service on ${C} is set in the proposal. The form below asks for a budget range so the proposal fits it.`]), ...safe.filter((b) => b.id !== "intro" && b.id !== "next").map(textSection), servicesSection(s.services)]} />
      <section aria-labelledby="start" className="space-y-4">
        <h2 id="start" className="text-2xl font-sans font-bold text-white">Request a proposal for {C}</h2>
        {safe.filter((b) => b.id === "next").map((b) => <p key={b.id} className="text-white/70 font-mono leading-relaxed">{b.paragraphs[0]}</p>)}
        <div className="grid"><EnquiryForm {...formProps(s, "service", d.service.slug, chainOption ? { chain: chainOption } : undefined)} /></div>
      </section>
      {c.place && <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0){c.place.kind === "neighbourhood" ? <>, <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> (ODbL)</> : null}.</p>}
      <VizFaq items={qa.map((q) => ({ question: q.q, answer: q.a }))} title={`Questions about ${inSentence(d.service.title)} on ${C}`} />
      <VizBoard idPrefix="vz-links" sections={[...links.map((l, i) => linkSection(`l${i}`, l.title, l.items)), linkSection("related", "Related pages", [...(grid ? [{ href: d.path, label: `${seoTitles(d).h1}: network figures and all stages` }] : []), { href: `/services/${d.service.slug}`, label: `${d.service.title}: the full service` }, ...d.related.map((r) => ({ href: r.path, label: r.label })), { href: "/services", label: "All TokenRocket services" }])]} />
    </InnerPage>
  )
}
