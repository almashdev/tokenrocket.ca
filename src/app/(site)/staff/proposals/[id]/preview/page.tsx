import type { Metadata } from "next"
import { ProposalView, type ProposalViewData } from "@/features/proposal/ProposalView"
import { doorRecord } from "@/server/staff-session"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Preview of the proposal | TokenRocket", robots: { index: false, follow: false } }

// The page of the client, for the person who writes the proposal. It stands in the site's own look, so it is the same page. The beacon does
// not count it (src/features/site/beacon.tsx).
export default async function ProposalPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const v = await doorRecord<ProposalViewData & { preview: string }>("proposal_preview", "enquiry_id", id)
  return <ProposalView v={v} token="" preview={{ status: v.preview, back: `/staff/proposals/${id}` }} />
}
