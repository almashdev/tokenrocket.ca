import type { Metadata } from "next"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard } from "@almash/kit/seo-viz"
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
      <VizBoard sections={[{ id: "countries", heading: "Countries", icon: "globe", paras: [], stats: [{ value: String(countries().length), label: "Countries with a page", key: true }], links: countries().map((c) => ({ href: `/in/${c.slug}`, label: c.name })) }]} />
      <p className="text-xs text-white/50 font-mono">Place data: <a href="https://www.geonames.org" className="underline">GeoNames</a> (CC BY 4.0).</p>
    </InnerPage>
  )
}
