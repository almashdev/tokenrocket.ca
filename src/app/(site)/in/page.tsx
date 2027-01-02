import type { Metadata } from "next"
import Link from "next/link"
import { LinkFilter } from "@/features/seo-pages/link-filter"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph } from "@/lib/site-seo"
import { PLACES_LEAD, byLetter } from "@/lib/seo-grid/hub"
import { RULES_GUIDE } from "@/lib/seo-grid/rules"
import { countries } from "@/lib/seo-grid/places"

export const dynamic = "force-dynamic"
const info = pageInfo("/in")
export const generateMetadata = (): Metadata => meta({ title: info.title, description: info.description, path: "/in" })
const FIRST: Array<[string, string]> = [["/in/canada", "Canada"], ["/in/united-states", "United States"], ["/in/united-kingdom", "United Kingdom"], ["/in/germany", "Germany"], ["/in/france", "France"], ["/in/singapore", "Singapore"], ["/in/united-arab-emirates", "United Arab Emirates"], ["/in/japan", "Japan"]]
export default async function Places() {
  const s = await site()
  return (
    <InnerPage title="Web3 growth services by country" kicker="Places" crumbs={[["Home", "/"], ["Places"]]}>
      <JsonLd json={pageGraph({ path: "/in", trail: [["Home", "/"], ["Places"]] as never })} />
      <p className="text-white/75 font-mono leading-relaxed">{PLACES_LEAD}</p>
      <p><Link href={RULES_GUIDE} className="text-red-400 font-mono underline underline-offset-4">Crypto marketing rules by region, with sources</Link></p>
      <ul className="flex flex-wrap gap-2">{FIRST.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex items-center min-h-11 px-4 rounded-full border border-white/10 text-sm font-mono text-white/80 hover:border-red-600/40 hover:text-white">{label}</Link></li>)}</ul>
      <LinkFilter noun="country" hint="Type a country" groups={byLetter(countries())} />
      <ServiceBar services={s.services} />
      <p className="text-xs text-white/60 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0).</p>
    </InnerPage>
  )
}
