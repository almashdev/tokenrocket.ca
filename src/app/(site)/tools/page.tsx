import type { Metadata } from "next"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { CtaBand } from "@/features/site/ui"
import { TOOLS_LEAD } from "@/features/tools/copy"
import { TOOLS, toolPath } from "@/features/tools/plan"
import { ToolCards } from "@/features/tools/cards"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph, SITE } from "@/lib/site-seo"

const info = pageInfo("/tools")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/tools" })

export default async function Tools() {
  const s = await site()
  const items = { "@type": "ItemList", name: "TokenRocket free planning tools", itemListElement: TOOLS.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: `${SITE.origin}${toolPath(t.slug)}` })) }
  return (
    <InnerPage title="Free planning tools" kicker="Free tools" crumbs={[["Home", "/"], ["Free tools"]]}>
      <JsonLd json={pageGraph({ path: "/tools", trail: [["Home", "/"], ["Free tools"]], nodes: [items] })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">{TOOLS_LEAD}</p>
      <ToolCards level="h2" />
      <ServiceBar services={s.services} />
      <CtaBand title="Rather have it planned for you?" />
    </InnerPage>
  )
}
