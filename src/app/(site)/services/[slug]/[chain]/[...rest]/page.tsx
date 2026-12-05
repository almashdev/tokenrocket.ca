import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { SeoPageView, seoMetadata } from "@/features/seo-pages/view"
import { parseMods } from "@/lib/seo-grid/grid"

// TR1 variants: /services/<service>/<chain>[/stage/<stage>][/for/<use case>][/in/<place>]. Built on demand from the base page; a wrong
// order, an unknown stage, use case or place answers 404. Indexed only when the base page passes the gate and the place is in the core.
type Props = { params: Promise<{ slug: string; chain: string; rest: string[] }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { slug, chain, rest } = await params; const m = parseMods(rest); return m ? seoMetadata("tr1", slug, chain, m) : { title: "Page not found | TokenRocket", robots: { index: false, follow: true } } }
export default async function ServiceOnChainVariant({ params }: Props) { const { slug, chain, rest } = await params; const m = parseMods(rest); if (!m) notFound(); return <SeoPageView family="tr1" service={slug} chain={chain} mods={m} /> }
