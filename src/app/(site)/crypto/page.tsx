import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph } from "@/lib/site-seo"
import { LETTERS, REASONS, coinBySlug, indexableCoins } from "@/lib/seo-grid/crypto"

// The front door of the coin grid (REQ-080): the coins by first letter, so every coin page is two clicks from here.
const info = pageInfo("/crypto")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/crypto" })
const chip = "inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:border-red-600/40 hover:text-white"
const MAJOR = ["bitcoin", "ethereum", "solana", "binancecoin", "ripple", "cardano", "dogecoin", "tron", "polkadot", "litecoin", "stellar", "near"]
export default function CryptoIndex() {
  const trail = [["Home", "/"], ["Crypto"]] as const
  return (
    <InnerPage title="Crypto marketing and launch help, by coin" kicker="Crypto" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: "/crypto", trail: trail as never })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">TokenRocket plans marketing, community growth and launches for crypto projects of any network. Pick your coin to see the work we do for it, by reason: {REASONS.length} reasons, from a first launch plan to a restart after a quiet period. We cover {indexableCoins().length.toLocaleString("en-CA")} coins and tokens from the open token lists.</p>
      <section aria-label="Popular coins" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Popular coins</h2>
        <ul className="flex flex-wrap gap-3">{MAJOR.map((s) => coinBySlug(s)).filter((c) => !!c).map((c) => <li key={c!.slug}><Link href={`/crypto/${c!.slug}`} className={chip}>{c!.name}</Link></li>)}</ul></section>
      <section aria-label="Every coin by letter" className="space-y-2"><h2 className="text-lg font-sans font-bold text-white">Every coin, by first letter</h2>
        <ul className="flex flex-wrap gap-3">{LETTERS.map((l) => <li key={l}><Link href={`/crypto-list/${l}`} className={chip}>{l === "0" ? "0 to 9" : l.toUpperCase()}</Link></li>)}</ul></section>
      <p className="text-white/60 font-mono">We promise no price, listing or return for any coin. <Link href="/contact" className="text-red-500 underline underline-offset-4">Tell us about your project</Link>.</p>
    </InnerPage>
  )
}
