import type { Metadata } from "next"
import Link from "next/link"
import { figureText, sourceText } from "@/features/account/reports"
import { Answer, ApproveForm } from "@/features/case-studies/ApproveForm"
import { CASE } from "@/features/case-studies/words"
import { InnerPage } from "@/features/site/inner-shell"
import { rpc } from "@/lib/db/repo"
import { isLinkToken, linkTokenHash } from "@/lib/link-token"
import type { CaseView } from "@/server/mobile-views/account-build"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Your case study | TokenRocket", robots: { index: false, follow: false } }

const Results = ({ v }: { v: CaseView }) => (
  <section aria-labelledby="results" className="space-y-3"><h2 id="results" className="text-xl font-sans font-bold text-white">Results it shows</h2>
    <dl className="grid gap-3 sm:grid-cols-2">{v.results.map((f, i) => <div key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-4"><dt className="font-mono text-sm text-white/60">{f.label}</dt><dd className="text-xl font-sans font-bold text-white">{figureText(f)}<span className="block font-mono text-xs font-normal text-white/60 pt-1">Source: {sourceText({ ...f, id: "" })}</span></dd></div>)}</dl>
    <p className="font-mono text-xs text-white/60">{CASE.figures}</p></section>)

// The client's side of a case study: read it, change words, approve or decline; later the same link withdraws it. The link is the key.
export default async function Approve({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const v = isLinkToken(token) ? await rpc<CaseView | null>("case_view", { p_token_sha256: await linkTokenHash(token) }) : null
  if (!v) return (
    <InnerPage title="This link does not work" crumbs={[["Home", "/"], ["Case study"]]}>
      <p className="text-white/70 font-mono">The link may be incomplete. Open it again from the email, or <Link href="/account/sign-in" className="underline text-red-500">sign in to your account</Link>.</p>
    </InnerPage>)
  if (v.status === "sent") return (
    <InnerPage title={`A case study about ${v.project}`} crumbs={[["Home", "/"], ["Case study"]]}>
      <p className="font-mono text-white/80">{CASE.lead}</p>
      <Results v={v} />
      <ApproveForm key={v.sha256} token={token} sha256={v.sha256} named={v.show_name} start={{ title: v.title, challenge: v.challenge, work: v.work, quote: v.quote, quote_by: v.quote_by, public_name: v.public_name }} />
    </InnerPage>)
  const on = v.status === "approved" || v.status === "published"
  return (
    <InnerPage title={on ? "You approved this case study" : "This case study is not published"} crumbs={[["Home", "/"], ["Case study"]]}>
      <p role="status" className="font-mono text-white/80" data-testid="case-state">{CASE.state[v.status] ?? CASE.state.draft}</p>
      {on && <>
        <section className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-3 font-mono text-sm text-white/80"><h2 className="text-xl font-sans font-bold text-white">{v.title}</h2><p>{v.show_name ? v.public_name : "Anonymous"}</p><p className="whitespace-pre-line">{v.challenge}</p><p className="whitespace-pre-line">{v.work}</p>{v.quote && <p>&ldquo;{v.quote}&rdquo;</p>}</section>
        <Results v={v} />
        {v.slug && <p><Link href={`/case-studies/${v.slug}`} className="underline text-red-500 font-mono">See it on the site</Link></p>}
        <Answer token={token} what="withdraw" button={CASE.withdraw} note="Why? (optional)" /></>}
    </InnerPage>)
}
