import type { Metadata } from "next"
import { faq } from "@almash/kit/seo"
import "@almash/kit/seo-viz/viz.css"
import { VizBoard, VizFaq } from "@almash/kit/seo-viz"
import { COMPARE_FAQ, COMPARE_H1, COMPARE_LEAD, compareKinds } from "@/features/seo-pages/compare-index"
import { blockIcon } from "@/features/seo-pages/viz"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { servicesSection } from "@/features/site/services"
import { CtaBand } from "@/features/site/ui"
import { pageInfo } from "@/lib/pages"
import { site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"
import { seoSitemap } from "@/server/seo-pages"

const info = pageInfo("/compare")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/compare" })

export default async function ComparePage() {
  const [s, pages] = await Promise.all([site(), seoSitemap().catch(() => [])])
  return (
    <InnerPage title={COMPARE_H1} kicker="Compare" crumbs={[["Home", "/"], ["Compare"]]}>
      <JsonLd json={pageGraph({ path: "/compare", trail: [["Home", "/"], ["Compare"]], nodes: [faq(COMPARE_FAQ.map((f) => ({ question: f.q, answer: f.a })))] })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">{COMPARE_LEAD}</p>
      <VizBoard sections={[...compareKinds(pages.map((p) => p.path)).map((k) => ({ id: k.id, heading: k.heading, icon: blockIcon("weigh"), paras: k.paragraphs, links: k.links })), servicesSection(s.services)]} />
      <VizFaq items={COMPARE_FAQ.map((f) => ({ question: f.q, answer: f.a }))} />
      <CtaBand title="Still between two options?" text="Tell us both. A person reads it and replies." />
    </InnerPage>
  )
}
