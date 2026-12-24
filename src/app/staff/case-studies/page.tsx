import Link from "next/link"
import { Badge, BTN, Card, Do, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { CASE_STATUS, type CaseList } from "@/features/case-studies/staff"
import { door } from "@/server/staff-session"

export const metadata = { title: "Case studies" }

// Case studies from delivered projects: start one, follow the client's answer, publish (Admin).
export default async function CaseStudies({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<CaseList>("staff_read", "case_studies"), searchParams])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Case studies</h1>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/70">Write it, send it to the client, and an Admin publishes it once they approve the exact text. The client can withdraw it at any time.</p>
    <Card title="Case studies">
      {r.rows.length ? <Table head={["Title", "Where it stands", "Project", "Changed"]} rows={r.rows.map((x) => [<Link key="o" href={`/staff/case-studies/${x.id}`} className="underline">{x.title || "No title yet"}</Link>,
        <Badge key="s" tone={CASE_STATUS[x.status]?.tone}>{CASE_STATUS[x.status]?.text ?? x.status}</Badge>, `${x.number} ${x.project}`, when(x.updated_at)])} /> : <Empty>No case study yet. Start one from a delivered project below.</Empty>}
    </Card>
    <Card title="Delivered projects without one">
      {r.ready.length ? <Table head={["Project", "Delivered", "Published figures", ""]} rows={r.ready.map((x) => [`${x.number} ${x.project}`, when(x.delivered_at), x.figures,
        <Do key="a" name="case_start" back="/staff/case-studies" params={{ project_id: x.project_id }}><button data-bm="primary" className={BTN}>Start a case study</button></Do>])} /> : <Empty>No delivered project waits for a case study.</Empty>}
    </Card>
  </>)
}
