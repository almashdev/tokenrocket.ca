import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { SeoPageView, seoMetadata } from "@/features/seo-pages/view"
import { parseMods } from "@/lib/seo-grid/grid"

// TR4 variants: /cost/<service>/<chain>[/stage/<stage>][/for/<use case>][/in/<place>], same rules as the service pages.
type Props = { params: Promise<{ service: string; chain: string; rest: string[] }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { service, chain, rest } = await params; const m = parseMods(rest); return m ? seoMetadata("tr4", service, chain, m) : { title: "Page not found | TokenRocket", robots: { index: false, follow: true } } }
export default async function CostOnChainVariant({ params }: Props) { const { service, chain, rest } = await params; const m = parseMods(rest); if (!m) notFound(); return <SeoPageView family="tr4" service={service} chain={chain} mods={m} /> }
