import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage } from "@/features/site/inner-shell"
import { ProposalView, type ProposalViewData } from "@/features/proposal/ProposalView"
import { rpc } from "@/lib/db/repo"
import { isLinkToken, linkTokenHash } from "@/lib/link-token"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Your proposal | TokenRocket", robots: { index: false, follow: false } }

// The emailed link is the key; nothing here is indexed.
export default async function ProposalPage({ params, }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const v = isLinkToken(token) ? await rpc<ProposalViewData | null>("proposal_view", { p_token_sha256: await linkTokenHash(token) }) : null
  if (!v) return (
    <InnerPage title="This link has no proposal" crumbs={[["Home", "/"], ["Proposal"]]}>
      <p className="text-white/70 font-mono">The link may be incomplete. Open it again from your proposal email, or <Link href="/account/sign-in" className="underline text-red-500">sign in to your account</Link>.</p>
    </InnerPage>)
  return <ProposalView v={v} token={token} />
}
