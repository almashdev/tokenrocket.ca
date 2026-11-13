import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { pageInfo } from "@/lib/pages"
import { site } from "@/lib/site"
import { meta, pageGraph, SITE } from "@/lib/site-seo"

const info = pageInfo("/services")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/services" })

export default async function Services() {
  const s = await site()
  const items = { "@type": "ItemList", name: "TokenRocket Services", itemListElement: s.services.map((v, i) => ({ "@type": "ListItem", position: i + 1, name: v.title, url: `${SITE.origin}/services/${v.slug}` })) }
  return (
    <InnerPage title="Everything You Need To Launch & Scale" kicker="Services" crumbs={[["Home", "/"], ["Services"]]}>
      <JsonLd json={pageGraph({ path: "/services", trail: [["Home", "/"], ["Services"]], nodes: [items] })} />
      <p className="text-white/60 font-mono leading-relaxed max-w-2xl">Six services, used alone or together. Each one follows the same four steps: discovery, strategy, execution and scale.</p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {s.services.map((v) => (
          <li key={v.slug} className="relative p-6 rounded-xl bg-white/[0.02] border border-white/5 hover:border-red-600/30 hover:bg-white/[0.04] transition-all">
            <h2 className="text-lg font-sans font-bold text-white mb-2"><Link href={`/services/${v.slug}`} className="hover:text-red-500 after:absolute after:inset-0">{v.title}</Link></h2>
            <p className="text-sm text-white/50 font-mono mb-3">{v.summary}</p>
            <p className="text-sm text-red-500 font-mono">{v.outcome}</p>
          </li>))}
      </ul>
      <p className="font-mono text-white/60">Not sure which fits? <Link href="/contact" className="text-red-500 underline underline-offset-4" data-track="cta">Tell us about your project</Link> and we will recommend a starting point.</p>
    </InnerPage>
  )
}
