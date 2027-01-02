import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { LinkFilter, type LinkItem } from "@/features/seo-pages/link-filter"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"
import { LETTERS, coinsByLetter, groupCoins, letterFacts } from "@/lib/seo-grid/crypto"

// Coins by first letter (REQ-080): one link to every coin page, folded by the first two letters with a filter.
type Props = { params: Promise<{ letter: string }> }
export const dynamic = "force-dynamic"
const label = (l: string) => (l === "0" ? "0 to 9" : l.toUpperCase())
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = (await params).letter
  if (!LETTERS.includes(l)) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: `Crypto Coins Starting With ${label(l)}`, description: `${coinsByLetter(l).length.toLocaleString("en-CA")} coins and tokens starting with ${label(l)}, each with a page on how TokenRocket plans marketing, community growth and a launch for it.`, path: `/crypto-list/${l}` })
}
export default async function CryptoLetter({ params }: Props) {
  const l = (await params).letter; if (!LETTERS.includes(l)) notFound()
  const trail = [["Home", "/"], ["Crypto", "/crypto"], [label(l)]] as const, s = await site()
  return (
    <InnerPage title={`Coins starting with ${label(l)}`} kicker="Crypto" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: `/crypto-list/${l}`, trail: trail as never })} />
      <p className="text-white/75 font-mono leading-relaxed">{letterFacts(l)}</p>
      <LinkFilter noun="coin" hint="A name or a symbol" groups={groupCoins(l).map((g) => ({ name: g.name, items: g.coins.map((c): LinkItem => [`/crypto/${c.slug}`, c.name, c.symbol]) }))} />
      <ServiceBar services={s.services} />
      <nav aria-label="Other letters"><ul className="flex flex-wrap gap-2">{LETTERS.filter((x) => x !== l).map((x) => <li key={x}><Link href={`/crypto-list/${x}`} className="inline-flex items-center justify-center min-w-11 min-h-11 px-3 rounded-full border border-white/10 text-sm font-mono text-white/80 hover:text-white">{label(x)}</Link></li>)}</ul></nav>
    </InnerPage>
  )
}
