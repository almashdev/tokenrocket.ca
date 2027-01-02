import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph } from "@/lib/site-seo"
import { LETTERS, REASONS, coinBySlug, findCoins, allCoins } from "@/lib/seo-grid/crypto"

// The front door of the coin grid (REQ-080): the coins by first letter, so every coin page is two clicks from here.
const info = pageInfo("/crypto")
type Props = { searchParams: Promise<{ q?: string }> }
const term = async (p: Props["searchParams"]) => { const { q } = await p; return typeof q === "string" ? q.trim().slice(0, 60) : "" }
export const generateMetadata = async ({ searchParams }: Props): Promise<Metadata> => meta({ title: info.title, description: info.description, path: "/crypto", noindex: !!(await term(searchParams)) })
const chip = "inline-flex items-center gap-1.5 min-h-11 px-4 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:border-red-600/40 hover:text-white"
const MAJOR = ["bitcoin", "ethereum", "solana", "binancecoin", "ripple", "cardano", "dogecoin", "tron", "polkadot", "litecoin", "stellar", "near"]
export default async function CryptoIndex({ searchParams }: Props) {
  const q = await term(searchParams), found = q ? findCoins(q) : [], s = await site()
  const trail = [["Home", "/"], ["Crypto"]] as const
  return (
    <InnerPage title="Crypto marketing and launch help, by coin" kicker="Crypto" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: "/crypto", trail: trail as never })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">TokenRocket plans marketing, community growth and launches for crypto projects of any network. Pick your coin to see the work we do for it, by reason: {REASONS.length} reasons, from a first launch plan to a restart after a quiet period. We cover {allCoins().length.toLocaleString("en-CA")} coins and tokens from the open token lists.</p>
      <form action="/crypto" role="search" className="space-y-2">
        <label htmlFor="coin-q" className="block text-sm font-mono text-white/70">Find your coin</label>
        <div className="flex gap-2 max-w-md"><input id="coin-q" name="q" type="search" defaultValue={q} maxLength={60} placeholder="A name or a symbol" autoComplete="off" className="min-w-0 flex-1 h-12 px-4 rounded-lg bg-white/5 border border-white/20 text-white font-mono text-base placeholder:text-white/50" />
          <button className="h-12 px-5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Find</button></div>
      </form>
      {q && <section aria-label="Coins found" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">{found.length ? `Coins that match "${q}"` : `No coin matches "${q}"`}</h2>
        {found.length ? <ul className="flex flex-wrap gap-3">{found.map((c) => <li key={c.slug}><Link href={`/crypto/${c.slug}`} className={chip}>{c.name} <span className="text-white/50">{c.symbol}</span></Link></li>)}</ul>
          : <p className="text-white/70 font-mono">Our list comes from the open token lists and may miss a new coin. We work with any network: <Link href="/contact" className="text-red-400 underline underline-offset-4">tell us about yours</Link>.</p>}</section>}
      <section aria-label="Popular coins" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Popular coins</h2>
        <ul className="flex flex-wrap gap-3">{MAJOR.map((m) => coinBySlug(m)).filter((c) => !!c).map((c) => <li key={c!.slug}><Link href={`/crypto/${c!.slug}`} className={chip}>{c!.name}</Link></li>)}</ul></section>
      <section aria-label="Every coin by letter" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Every coin, by first letter</h2>
        <ul className="flex flex-wrap gap-3">{LETTERS.map((l) => <li key={l}><Link href={`/crypto-list/${l}`} className={chip}>{l === "0" ? "0 to 9" : l.toUpperCase()}</Link></li>)}</ul></section>
      <ServiceBar services={s.services} />
      <p className="text-white/60 font-mono">We promise no price, listing or return for any coin. <Link href="/contact" className="text-red-500 underline underline-offset-4">Tell us about your project</Link>.</p>
    </InnerPage>
  )
}
