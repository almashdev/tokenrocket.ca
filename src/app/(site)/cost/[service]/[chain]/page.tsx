import type { Metadata } from "next"
import { SeoPageView, seoMetadata } from "@/features/seo-pages/view"

// TR4: what a service costs on a chain. Our fee from the price list, the network's fee from live data, nothing invented.
type Props = { params: Promise<{ service: string; chain: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { service, chain } = await params; return seoMetadata("tr4", service, chain) }
export default async function CostOnChain({ params }: Props) { const { service, chain } = await params; return <SeoPageView family="tr4" service={service} chain={chain} /> }
