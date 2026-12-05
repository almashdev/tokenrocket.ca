import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { meta, pageGraph } from "@/lib/site-seo"
import { countries } from "@/lib/seo-grid/places"

export const dynamic = "force-dynamic"
export const generateMetadata = (): Metadata => meta({ title: "TokenRocket Services by Country", description: "Where TokenRocket works with project teams: every country, online. Pick a country to see the services and what is coming soon.", path: "/in" })
export default function Places() {
  return (
    <InnerPage title="Web3 growth services by country" kicker="Places" crumbs={[["Home", "/"], ["Places"]]}>
      <JsonLd json={pageGraph({ path: "/in", trail: [["Home", "/"], ["Places"]] as never })} />
      <p className="text-white/70 font-mono leading-relaxed">TokenRocket works online with project teams anywhere. Choose a country to see its page; reviews of local rules are coming soon and are never stated here before they are done.</p>
      <ul className="flex flex-wrap gap-2">{countries().map((c) => <li key={c.slug}><Link href={`/in/${c.slug}`} className="inline-block px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:text-white">{c.name}</Link></li>)}</ul>
      <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0).</p>
    </InnerPage>
  )
}
