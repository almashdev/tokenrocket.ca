import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { meta, pageGraph } from "@/lib/site-seo"
import { LETTERS, coinsByLetter } from "@/lib/seo-grid/crypto"

// Coins by first letter (REQ-080): one link to every coin page that passes the gate.
type Props = { params: Promise<{ letter: string }> }
export const dynamic = "force-dynamic"
const label = (l: string) => (l === "0" ? "0 to 9" : l.toUpperCase())
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = (await params).letter
  if (!LETTERS.includes(l)) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: `Crypto Coins Starting With ${label(l)}`, description: `Every coin and token starting with ${label(l)} that TokenRocket plans marketing, community growth and launches for, with a page for each reason a team comes to us.`, path: `/crypto-list/${l}` })
}
export default async function CryptoLetter({ params }: Props) {
  const l = (await params).letter; if (!LETTERS.includes(l)) notFound()
  const coins = coinsByLetter(l), trail = [["Home", "/"], ["Crypto", "/crypto"], [label(l)]] as const
  return (
    <InnerPage title={`Coins starting with ${label(l)}`} kicker="Crypto" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: `/crypto-list/${l}`, trail: trail as never })} />
      <ul className="flex flex-wrap gap-2">{coins.map((c) => <li key={c.slug}><Link href={`/crypto/${c.slug}`} className="inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:text-white">{c.name}</Link></li>)}</ul>
    </InnerPage>
  )
}
