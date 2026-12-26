import Link from "next/link"
import { notFound } from "next/navigation"
import "@almash/kit/sign-docs/sign-docs.css"
import type { DocView } from "@almash/kit/sign-docs"
import { SignDoc } from "@almash/kit/sign-docs/Staff"
import { SIGN_WORDS } from "@/features/documents-to-sign/words"
import { isRefusal } from "@/server/sign-docs"
import { door } from "@/server/staff-session"

export const metadata = { title: "Document to sign" }
export default async function DocumentToSign({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) notFound()
  const d = await door<DocView>("staff_read", "sign_doc", { id }).catch((e: unknown) => { if (isRefusal(e)) return null; throw e })
  if (!d) notFound()
  return (<>
    <p className="text-sm font-mono"><Link href="/staff/to-sign" className="underline text-white/80">Documents to sign</Link></p>
    <h1 className="text-2xl font-sans font-extrabold text-white break-words">{d.title}</h1>
    <p className="text-sm font-mono text-white/70">{d.number}{d.by ? `, made by ${d.by}` : ""}</p>
    <SignDoc doc={d} words={SIGN_WORDS} />
  </>)
}
