import "@almash/kit/sign-docs/sign-docs.css"
import type { DocRow } from "@almash/kit/sign-docs"
import { SignDocsList } from "@almash/kit/sign-docs/SignDocsList"
import { SignDocUpload } from "@almash/kit/sign-docs/Staff"
import { SIGN_WORDS } from "@/features/documents-to-sign/words"
import { Card, FindIn } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Documents to sign" }
// Documents to sign (REQ-112): upload any PDF, check the places the tool found, send it, and follow it until it is signed.
export default async function ToSign({ searchParams }: { searchParams: Q }) {
  const q = String((await searchParams).q ?? "").slice(0, 60), rows = await door<DocRow[]>("staff_read", "sign_docs", { q })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Documents to sign</h1>
    <p className="text-sm font-mono text-white/70">Send any PDF to be signed: a confidentiality agreement, a letter, a contract with a partner. A statement of work is signed with its proposal, not here.</p>
    <Card title="New document"><SignDocUpload words={SIGN_WORDS} /></Card>
    <FindIn action="/staff/to-sign" q={q} label="Title, number, name or email" />
    {q && !rows.length ? <p className="text-sm font-mono text-white/70">No document fits that search.</p> : <SignDocsList rows={rows} words={SIGN_WORDS} />}
  </>)
}
