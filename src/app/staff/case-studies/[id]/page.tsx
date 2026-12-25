import Link from "next/link"
import { CaseForm } from "@/features/case-studies/CaseForm"
import { CASE_STATUS, nextStep, pickList, type StaffCase } from "@/features/case-studies/staff"
import { figureText, sourceText } from "@/features/account/reports"
import { Badge, BTN, BTN_QUIET, Card, Do, Notice, Table } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { publishCase } from "@/server/actions/case-studies"
import { doorRecord } from "@/server/staff-session"

export const metadata = { title: "Case study" }

// One case study: its text and figures while it is ours to change, the approved text after that.
export default async function StaffCaseStudy({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const c = await doorRecord<StaffCase>("case_study", "id", id)
  const back = `/staff/case-studies/${id}`, edit = !["sent", "published"].includes(c.status), st = CASE_STATUS[c.status]
  return (<>
    <p className="text-sm font-mono text-white/50"><Link href="/staff/case-studies" className="underline">Case studies</Link> / <Link href={`/staff/projects/${c.project_id}`} className="underline">{c.number}</Link></p>
    <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">{c.title || `Case study for ${c.project}`}</h1><Badge tone={st?.tone}>{st?.text ?? c.status}</Badge></div>
    <Notice q={q} />
    <Card title="Next step">
      <p className="text-sm font-mono text-white/80">{nextStep(c)}</p>
      {c.client_note && <p className="text-sm font-mono text-amber-300">The client wrote: {c.client_note}</p>}
      <div className="flex flex-wrap gap-2">
        {c.status === "sent" && <Do name="case_take_back" back={back} params={{ id }}><button data-bm="ghost" className={BTN_QUIET}>Take it back</button></Do>}
        {c.admin && (c.status === "approved" || c.status === "published") && <form action={publishCase}><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={c.status === "approved" ? "publish" : "unpublish"} /><button data-bm={c.status === "approved" ? "primary" : "ghost"} className={c.status === "approved" ? BTN : BTN_QUIET}>{c.status === "approved" ? "Publish on the site" : "Take it off the site"}</button></form>}
        {c.status === "published" && c.slug && <Link href={`/case-studies/${c.slug}`} className={BTN_QUIET}>See it on the site</Link>}
      </div>
    </Card>
    {["approved", "published", "sent"].includes(c.status) && <Card title={c.status === "sent" ? "What the client is reading" : "What the client approved"}>
      <Table head={["", ""]} rows={[["Title", c.title], ["The challenge", c.challenge], ["What we did", c.work], ["Quote", c.quote ? `${c.quote}${c.quote_by ? ` (${c.quote_by})` : ""}` : "None"], ["Name shown", c.status === "sent" ? "The client chooses" : c.show_name ? c.public_name : "Anonymous"]]} />
      <Table head={["Result", "Value", "Source"]} rows={c.results.map((f) => [f.label, figureText(f), sourceText({ ...f, id: f.figure_id })])} /></Card>}
    {edit && <Card title={c.status === "approved" ? "Change it (needs a new approval)" : "The text"}>
      <CaseForm id={id} start={{ title: c.title, challenge: c.challenge, work: c.work, quote: c.quote, quote_by: c.quote_by }} figures={pickList(c)} picked={c.results.map((f) => f.figure_id)} /></Card>}
  </>)
}
