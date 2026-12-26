import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import "@almash/kit/sign-docs/sign-docs.css"
import { CONSENT_TEXT } from "@almash/kit/esign"
import { signDay } from "@almash/kit/sign-docs"
import { SignDocument } from "@almash/kit/sign-docs/SignForm"
import { SIGN_WORDS } from "@/features/documents-to-sign/words"
import { InnerPage } from "@/features/site/inner-shell"
import { signDocs } from "@/server/sign-docs"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Sign a document | TokenRocket", robots: { index: false, follow: false }, referrer: "no-referrer" }
const Frame = ({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) => (
  <InnerPage title={title} crumbs={[["Home", "/"], ["Document"]]}><p className="font-mono text-white/80">{lead}</p>{children}</InnerPage>)
const Help = () => <p className="font-mono text-white/70">Reply to the email it came with, or <Link href="/contact" className="underline text-red-500">write to us</Link>, and we send you a new link.</p>
/** A document to sign, by its private link (REQ-112): read it, fill in the marked places, sign. No account is needed. */
export default async function SignDocumentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f]{64}$/.test(token)) notFound()
  const d = await signDocs.open(token, await headers())
  if (d === "limited") return <Frame title="Wait a little" lead="This page was opened too many times in the last hour. Try again later." />
  if (!d) return <Frame title="This link does not work" lead="It is not complete, or the document was withdrawn."><Help /></Frame>
  if (d.status === "expired") return <Frame title="This link has ended" lead="The time to sign is over."><Help /></Frame>
  return (
    <Frame title={d.title} lead={`${d.number}, for ${d.name}.${d.status === "open" ? ` Read it, fill in the marked places and sign by ${signDay(d.until, SIGN_WORDS.timeZone)}.` : ""}`}>
      <SignDocument token={token} doc={d} timeZone={SIGN_WORDS.timeZone} consent={CONSENT_TEXT} />
    </Frame>)
}
