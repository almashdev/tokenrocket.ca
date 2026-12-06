import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { faq } from "@almash/kit/seo"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { list as settingList, site } from "@/lib/site"
import { meta, pageGraph, serviceNode } from "@/lib/site-seo"
import { FEATURES, REASONS, coinBySlug, coinIndexable, cryptoDescription, cryptoH1, cryptoPath, cryptoText, cryptoTitle, featureBySlug, parseCrypto, reasonBySlug, safeBlocks } from "@/lib/seo-grid/crypto"
import { isCore, nearby, placeBySlug, placeCtx } from "@/lib/seo-grid/places"
import { seoSitemap } from "@/server/seo-pages"

// The coin grid page (REQ-080): /crypto/<coin>[/<reason>[/<feature>]][/in/<place>], built on demand from the kit coin list. Indexable only
// when the coin passes the list gate and its place (if any) is in the core; every other address is served with noindex, follow.
const chip = "inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:border-red-600/40 hover:text-white"
function build(slug: string, rest: string[]) {
  const coin = coinBySlug(slug), m = parseCrypto(rest); if (!coin || !m) return null
  const row = m.place ? placeBySlug(m.place) : null; if (m.place && !row) return null
  const reason = reasonBySlug(m.reason), feature = featureBySlug(m.feature), place = row ? placeCtx(row) : null
  const indexable = coinIndexable(coin.slug) && (!place || isCore(place.slug))
  return { coin, m, reason, feature, place, row, path: cryptoPath(coin.slug, m), indexable }
}
export async function cryptoMetadata(slug: string, rest: string[]): Promise<Metadata> {
  const x = build(slug, rest)
  if (!x) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: cryptoTitle(x.coin, x, x.place), description: cryptoDescription(x.coin, x, x.place), path: x.path, noindex: !x.indexable })
}
export async function CryptoView({ slug, rest }: { slug: string; rest: string[] }) {
  const x = build(slug, rest); if (!x) notFound()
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
  const near = place ? nearby(x.row!, 6) : []
  const chainOption = links[0] ? settingList(s, "form.chains").find((c) => c.toLowerCase().replace(/\s+/g, "-") === links[0]!.chain || c === links[0]!.network) : undefined
  return (
    <InnerPage title={h1} kicker={reason ? "Crypto marketing" : "Coin"} crumbs={crumbs}>
      <JsonLd json={pageGraph({ path: x.path, trail: crumbs as never, nodes: [reason && svc ? serviceNode({ name: h1, path: x.path, description }) : null, t.faq.length >= 3 ? faq(t.faq.map((q) => ({ question: q.q, answer: q.a }))) : null] })} />
      {blocks.filter((b) => b.id === "intro").map((b) => <div key={b.id} className="space-y-3">{b.paragraphs.map((p, i) => <p key={i} className={i === 0 ? "text-lg text-white/80 font-mono leading-relaxed" : "text-white/70 font-mono leading-relaxed"}>{p}</p>)}</div>)}
      <section aria-labelledby="coin" className="space-y-4">
        <h2 id="coin" className="text-2xl font-sans font-bold text-white">{coin.name} in the open token lists</h2>
        <div className="overflow-x-auto rounded-xl border border-white/10" tabIndex={0} role="group" aria-label={`${coin.name} facts`}>
          <table className="min-w-full text-sm font-mono">
            <thead><tr><th scope="col" className="text-left px-4 py-2 text-white/60 font-semibold">Fact</th><th scope="col" className="text-left px-4 py-2 text-white/60 font-semibold">Value</th></tr></thead>
            <tbody>
              <tr className="border-t border-white/5"><th scope="row" className="text-left font-normal px-4 py-2 text-white/70">Name</th><td className="px-4 py-2 text-white">{coin.name}</td></tr>
              <tr className="border-t border-white/5"><th scope="row" className="text-left font-normal px-4 py-2 text-white/70">Symbol</th><td className="px-4 py-2 text-white">{coin.symbol}</td></tr>
              {coin.networks.length > 0 && <tr className="border-t border-white/5"><th scope="row" className="text-left font-normal px-4 py-2 text-white/70">Networks</th><td className="px-4 py-2 text-white">{coin.networks.join(", ")}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-white/50 font-mono">Source: the open token lists (CoinGecko ids). We show no price, rank or market figure.</p>
      </section>
      {blocks.filter((b) => b.id !== "intro" && b.id !== "next").map((b) => (
        <section key={b.id} aria-labelledby={`b-${b.id}`} className="space-y-3">
          <h2 id={`b-${b.id}`} className="text-2xl font-sans font-bold text-white">{b.heading}</h2>
          {b.paragraphs.map((p, i) => <p key={i} className="text-white/70 font-mono leading-relaxed">{p}</p>)}
        </section>))}
      <section aria-labelledby="faq" className="space-y-4">
        <h2 id="faq" className="text-2xl font-sans font-bold text-white">Questions about {coin.name}</h2>
        <dl className="space-y-4">{t.faq.map((q) => (<div key={q.q} className="p-4 rounded-xl bg-white/[0.02] border border-white/5"><dt className="font-sans font-semibold text-white">{q.q}</dt><dd className="text-sm text-white/60 font-mono mt-2 leading-relaxed">{q.a}</dd></div>))}</dl>
      </section>
      <section aria-labelledby="start" className="space-y-4">
        <h2 id="start" className="text-2xl font-sans font-bold text-white">Request a proposal</h2>
        {blocks.filter((b) => b.id === "next").map((b) => <p key={b.id} className="text-white/70 font-mono leading-relaxed">{b.paragraphs[0]}</p>)}
        <div className="grid"><EnquiryForm {...formProps(s, "service", svc?.slug, chainOption ? { chain: chainOption } : undefined)} /></div>
      </section>
      {!reason && <section aria-label="Reasons" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Why teams come to us</h2><ul className="flex flex-wrap gap-3">{REASONS.map((r) => <li key={r.slug}><Link href={cryptoPath(coin.slug, { reason: r.slug, feature: null, place: m.place })} className={chip}>{r.title}</Link></li>)}</ul></section>}
      {reason && !feature && <section aria-label="Features" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">What the work includes</h2><ul className="flex flex-wrap gap-3">{FEATURES.map((f) => <li key={f.slug}><Link href={cryptoPath(coin.slug, { reason: reason.slug, feature: f.slug, place: m.place })} className={chip}>{f.title}</Link></li>)}</ul></section>}
      {reason && <section aria-label="Related" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Related pages</h2><ul className="flex flex-wrap gap-3">
        <li><Link href={cryptoPath(coin.slug, { reason: null, feature: null, place: null })} className={chip}>All TokenRocket work for {coin.name}</Link></li>
        {reason && svc && <li><Link href={`/services/${svc.slug}`} className={chip}>{svc.title}: the full service</Link></li>}
        {links.map((l) => <li key={l.chain}><Link href={`/services/${svc!.slug}/${l.chain}`} className={chip}>{svc!.title} on {l.network}</Link></li>)}
        {REASONS.filter((r) => r.service === reason.service && r.slug !== reason.slug).slice(0, 4).map((r) => <li key={r.slug}><Link href={cryptoPath(coin.slug, { reason: r.slug, feature: null, place: m.place })} className={chip}>{r.title}</Link></li>)}
      </ul></section>}
      {near.length > 0 && <section aria-label="Nearby" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Near {place!.name}</h2><ul className="flex flex-wrap gap-3">{near.map((q) => <li key={q.slug}><Link href={cryptoPath(coin.slug, { ...m, place: q.slug })} className={chip}>{q.name}</Link></li>)}</ul></section>}
      {place && <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0){place.kind === "neighbourhood" ? <>, <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> (ODbL)</> : null}.</p>}
      <p className="text-xs text-white/50 font-mono">{coin.name} is named here only to describe the project we plan for. Nothing on this page is investment advice.</p>
    </InnerPage>
  )
}
