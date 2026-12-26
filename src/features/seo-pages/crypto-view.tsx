import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { redirectIfRetired } from "@almash/kit/src/seo/removed-pages-next.ts"
import { retiredSlug } from "@/lib/seo-grid/retired"
import { faq } from "@almash/kit/seo"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { list as settingList, site } from "@/lib/site"
import { meta, pageGraph, serviceNode } from "@/lib/site-seo"
import { FEATURES, REASONS, coinBySlug, coinIndexable, coinRows, cryptoDescription, cryptoH1, cryptoPath, cryptoText, cryptoTitle, featureBySlug, parseCrypto, reasonBySlug, safeBlocks } from "@/lib/seo-grid/crypto"
import { inCoinGrid, isCore, nearby, placeBySlug, placeCtx } from "@/lib/seo-grid/places"
import { regionSources } from "@/lib/seo-grid/rules"
import { PLAYBOOKS, playbookForReason, playbookPath, playbooksForService } from "@/features/playbooks"
import { found } from "@/server/found"
import { seoSitemap } from "@/server/seo-pages"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard, VizFaq } from "@almash/kit/seo-viz"
import { servicesSection } from "@/features/site/services"
import { factsSection, linkSection, textSection } from "./viz"

// The coin grid page (REQ-080): /crypto/<coin>[/<reason>[/<feature>]][/in/<place>], built on demand from the kit coin list. Indexable only
// when the coin passes the list gate and its place (if any) is in the core; every other address is served with noindex, follow.
export function cryptoPage(slug: string, rest: string[]) {
  const coin = coinBySlug(slug), m = parseCrypto(rest); if (!coin || !m) return null
  const row = m.place ? placeBySlug(m.place) : null; if (m.place && (!row || !inCoinGrid(row))) return null
  const reason = reasonBySlug(m.reason), feature = featureBySlug(m.feature), place = row ? placeCtx(row) : null
  const indexable = coinIndexable(coin.slug) && (!place || isCore(place.slug))
  return { coin, m, reason, feature, place, row, path: cryptoPath(coin.slug, m), indexable }
}
export async function cryptoMetadata(slug: string, rest: string[]): Promise<Metadata> {
  const x = cryptoPage(slug, rest)
  if (!x) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: cryptoTitle(x.coin, x, x.place), description: cryptoDescription(x.coin, x, x.place), path: x.path, noindex: !x.indexable && !(await found.has(x.path)) })
}
export async function CryptoView({ slug, rest }: { slug: string; rest: string[] }) {
  const x = cryptoPage(slug, rest); if (!x) { redirectIfRetired(`/crypto/${slug}/${rest.join("/")}`, retiredSlug); notFound() }
  const { coin, reason, feature, place, m } = x
  const s = await site(), t = cryptoText(coin, reason, feature, place), blocks = safeBlocks(t.blocks)
  const passing = new Set((await seoSitemap().catch(() => [])).map((r) => r.path))
  const svc = reason ? s.services.find((v) => v.slug === reason.service) : null
  const links = t.chainLinks.filter((l) => svc && passing.has(`/services/${svc.slug}/${l.chain}`))
  const crumbs: Array<[string, string?]> = [["Home", "/"], ["Crypto", "/crypto"], reason || place ? [coin.name, cryptoPath(coin.slug, { reason: null, feature: null, place: null })] : [coin.name]]
  if (reason) crumbs.push(feature || place ? [reason.short, cryptoPath(coin.slug, { reason: reason.slug, feature: null, place: null })] : [reason.short])
  if (feature) crumbs.push(place ? [feature.short, cryptoPath(coin.slug, { reason: m.reason, feature: m.feature, place: null })] : [feature.short])
  if (place) crumbs.push([place.name])
  const h1 = cryptoH1(coin, x, place), description = cryptoDescription(coin, x, place)
  const around = place ? nearby(x.row!, 16) : []
  const near = around.filter((q) => inCoinGrid(q)).slice(0, 6)
  const alsoNear = around.filter((q) => !inCoinGrid(q)).slice(0, 8)
  const deep = reason ? [playbookForReason(reason.slug)!, ...playbooksForService(reason.service)] : PLAYBOOKS.filter((p) => p.coins.includes(coin.slug)).concat(PLAYBOOKS.slice(0, 4))
  const guides = [...new Map(deep.map((p) => [p.slug, { href: playbookPath(p.slug), label: p.title }])).values()].slice(0, 4)
  const chainOption = links[0] ? settingList(s, "form.chains").find((c) => c.toLowerCase().replace(/\s+/g, "-") === links[0]!.chain || c === links[0]!.network) : undefined
  return (
    <InnerPage title={h1} kicker={reason ? "Crypto marketing" : "Coin"} crumbs={crumbs}>
      <JsonLd json={pageGraph({ path: x.path, trail: crumbs as never, nodes: [reason && svc ? serviceNode({ name: h1, path: x.path, description }) : null, t.faq.length >= 3 ? faq(t.faq.map((q) => ({ question: q.q, answer: q.a }))) : null] })} />
      {blocks.filter((b) => b.id === "intro").map((b) => <div key={b.id} className="space-y-3">{b.paragraphs.map((p, i) => <p key={i} className={i === 0 ? "text-lg text-white/80 font-mono leading-relaxed" : "text-white/70 font-mono leading-relaxed"}>{p}</p>)}</div>)}
      <VizBoard sections={[factsSection(`${coin.name} in the open token lists`, coinRows(coin), ["Source: the open token lists (CoinGecko ids). We show no price, rank or market figure."]), ...blocks.filter((b) => b.id !== "intro" && b.id !== "next").map(textSection), servicesSection(s.services)]} />
      <section aria-labelledby="start" className="space-y-4">
        <h2 id="start" className="text-2xl font-sans font-bold text-white">Request a proposal</h2>
        {blocks.filter((b) => b.id === "next").map((b) => <p key={b.id} className="text-white/70 font-mono leading-relaxed">{b.paragraphs[0]}</p>)}
        <div className="grid"><EnquiryForm {...formProps(s, "service", svc?.slug, chainOption ? { chain: chainOption } : undefined)} /></div>
      </section>
      <VizFaq items={t.faq.map((q) => ({ question: q.q, answer: q.a }))} title={`Questions about ${coin.name}`} />
      <VizBoard idPrefix="vz-links" sections={[
        ...(!reason ? [linkSection("reasons", "Why teams come to us", REASONS.map((r) => ({ href: cryptoPath(coin.slug, { reason: r.slug, feature: null, place: m.place }), label: r.title })))] : []),
        ...(reason && !feature ? [linkSection("features", "What the work includes", FEATURES.map((f) => ({ href: cryptoPath(coin.slug, { reason: reason.slug, feature: f.slug, place: m.place }), label: f.title })))] : []),
        ...(reason ? [linkSection("related", "Related pages", [{ href: cryptoPath(coin.slug, { reason: null, feature: null, place: null }), label: `All TokenRocket work for ${coin.name}` }, ...(svc ? [{ href: `/services/${svc.slug}`, label: `${svc.title}: the full service` }] : []), ...links.map((l) => ({ href: `/services/${svc!.slug}/${l.chain}`, label: `${svc!.title} on ${l.network}` })), ...REASONS.filter((r) => r.service === reason.service && r.slug !== reason.slug).slice(0, 4).map((r) => ({ href: cryptoPath(coin.slug, { reason: r.slug, feature: null, place: m.place }), label: r.title }))])] : []),
        linkSection("playbooks", "Playbooks for this work", guides),
        ...(place && regionSources(place.iso).length ? [linkSection("official", "Official pages we read", regionSources(place.iso), "shield")] : []),
        ...(alsoNear.length ? [factsSection(`Also close to ${place!.say}`, [["Other places nearby", alsoNear.map((q) => q.name).join(", "), "GeoNames"]], ["These places have no page of their own; their names are here so the page holds what we know of the area."])] : []),
        ...(near.length ? [linkSection("near", `Near ${place!.say}`, near.map((q) => ({ href: cryptoPath(coin.slug, { ...m, place: q.slug }), label: q.name })), "globe")] : [])]} />
      {place && <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0){place.kind === "neighbourhood" ? <>, <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> (ODbL)</> : null}.</p>}
      <p className="text-xs text-white/50 font-mono">{coin.name} is named here only to describe the project we plan for. Nothing on this page is investment advice.</p>
    </InnerPage>
  )
}
