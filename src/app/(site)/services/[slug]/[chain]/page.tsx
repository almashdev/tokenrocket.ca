import type { Metadata } from "next"
import { SeoPageView, seoMetadata } from "@/features/seo-pages/view"

// TR1: a service on a chain. Generated on demand (nothing is pre-built); unknown or switched-off terms answer 404.
type Props = { params: Promise<{ slug: string; chain: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { slug, chain } = await params; return seoMetadata("tr1", slug, chain) }
export default async function ServiceOnChain({ params }: Props) { const { slug, chain } = await params; return <SeoPageView family="tr1" service={slug} chain={chain} /> }
