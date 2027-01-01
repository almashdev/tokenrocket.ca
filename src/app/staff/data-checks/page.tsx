import { stop } from '@almash/kit/time';
import Link from "next/link"
import { readIssues } from "@almash/kit/data-checks"
import { Badge, Card, Empty, Notice, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { AnswerForms, RemindForm, type CheckSubject } from "@/features/portal/DataChecks"
import { listData } from "@almash/kit/list"
import { ListRows, ListTools } from "@almash/kit/list/tools"
import { door } from "@/server/staff-session"

export const metadata = { title: "Data checks" }

interface Row { id: string; number?: string; name: string; company?: string | null; project_id?: string; issues: unknown; reminded_at: string | null }
const BACK = "/staff/data-checks"

function Rows({ rows, subject }: { rows: Row[]; subject: CheckSubject }) {
  const drawn = rows.map((r) => {
    const href = subject === "project" ? `/staff/projects/${r.id}` : r.project_id ? `/staff/projects/${r.project_id}` : null
    const title = subject === "project" ? `${r.number} ${r.name}` : [r.name, r.company].filter(Boolean).join(", ")
    return (<li key={r.id} className="space-y-2">
      <p className="text-white">{href ? <Link href={href} className="underline font-semibold">{title}</Link> : <b>{title}</b>}{r.reminded_at ? <span className="text-white/60 text-sm"> Last reminder {stop(when(r.reminded_at))}</span> : null}</p>
      <ul className="space-y-3">{readIssues(r.issues).map((i) => (<li key={i.key} data-check={i.key} className="text-sm text-white/90 space-y-2">
        <p><Badge tone={i.severity === "blocking" ? "hot" : "warm"}>{i.severity === "blocking" ? "must fix" : "check"}</Badge> {i.message} <span className="text-white/60">{i.fix}</span></p>
        {i.severity !== "blocking" ? <div className="flex flex-wrap items-end gap-3"><AnswerForms issue={i} subjectId={r.id} back={BACK} /></div> : null}</li>))}</ul>
      <RemindForm subject={subject} id={r.id} back={BACK} />
    </li>)
  })
  return <ListTools data={listData(drawn, [], { id: `checks-${subject}` })}><ul className="space-y-5"><ListRows /></ul></ListTools>
}

// Records with something missing or not matching (REQ-029): a statement of work not signed, tax charged for the wrong
// region, a statement of work signed in another name, a client with no country, company or full name. Every staff role
// sees the list; warnings can be put off or marked correct with the reason, and staff email the client what to fix at
// most once a day. The client sees their own list in their account.
export default async function DataChecks({ searchParams }: { searchParams: Q }) {
  const [d, q] = await Promise.all([door<{ projects: Row[]; clients: Row[] }>("staff_read", "data_checks"), searchParams])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Data checks</h1>
    <p className="text-sm text-white/70">Details that are missing or do not match. Must fix ones stop the work; the others are warnings to check with the client.</p>
    <Notice q={q} />
    <Card title="Projects">{d.projects.length ? <Rows rows={d.projects} subject="project" /> : <Empty>Every project under way checks out.</Empty>}</Card>
    <Card title="Clients">{d.clients.length ? <Rows rows={d.clients} subject="client" /> : <Empty>Every client with a project under way checks out.</Empty>}</Card>
  </>)
}
