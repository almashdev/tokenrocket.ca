import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { playbookBySlug } from "@/features/playbooks"
import { PlaybookView, playbookMetadata } from "@/features/playbooks/view"
import { site } from "@/lib/site"

export const dynamic = "force-dynamic"
type Props = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = playbookBySlug((await params).slug)
  return p ? playbookMetadata(p) : { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
}
export default async function PlaybookPage({ params }: Props) {
  const p = playbookBySlug((await params).slug)
  if (!p) notFound()
  return <PlaybookView p={p} s={await site()} />
}
