import type { Metadata } from "next"
import { CompareView, compareMetadata } from "@/features/seo-pages/compare-view"

// Comparisons: chain vs chain, service vs service, in-house vs agency, launchpad vs own launch, each with an optional use case and place.
type Props = { params: Promise<{ slug: string[] }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> { return compareMetadata((await params).slug) }
export default async function ComparePage({ params }: Props) { return <CompareView slug={(await params).slug} /> }
