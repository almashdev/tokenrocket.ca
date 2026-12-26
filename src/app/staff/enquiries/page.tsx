import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, Tabs, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Enquiries" }

interface Enq { id: string; number: string; status: string; project_name: string; stage: string | null; budget_band: string | null; chain: string | null; services: string[]; created_at: string; lead_id: string | null; assignee_name: string | null; may: boolean }
const STATUSES = ["new", "reviewing", "proposal", "won", "lost", "cancelled"]
export default async function Enquiries({ searchParams }: { searchParams: Q }) {
  const q = await searchParams
  const status = STATUSES.includes(q.status ?? "") ? q.status! : ""
  const here = status ? `/staff/enquiries?status=${status}` : "/staff/enquiries"
  const r = await door<{ rows: Enq[] }>("staff_read", "enquiries", { limit: 100, ...(status ? { status } : {}) })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Enquiries</h1>
    <Notice q={q} />
    <Tabs label="Enquiry status" items={["", ...STATUSES].map((s) => ({ label: s ? s[0]!.toUpperCase() + s.slice(1) : "All", href: s ? `/staff/enquiries?status=${s}` : "/staff/enquiries", on: s === status }))} />
    <Card>{r.rows.length ? <Table list={{ filters: ["Stage", "Chain", "Owner"] }} head={["Number", "Project", "Stage", "Budget", "Chain", "Received", "Owner", "Proposal", "Status"]} rows={r.rows.map((e) => [
      e.lead_id ? <Link key="n" href={`/staff/leads/${e.lead_id}`} className="underline text-white">{e.number}</Link> : e.number, e.project_name, e.stage, e.budget_band, e.chain, when(e.created_at), e.assignee_name ?? "Open pool", <Link key="pr" href={`/staff/proposals/${e.id}`} className="underline text-white" data-guide="enquiry-proposal">Proposal</Link>,
      !e.may ? <Badge key="s" tone={e.status === "won" ? "ok" : "muted"}>{e.status}</Badge> : <Do key="s" name="enquiry_status" back={here} params={{ id: e.id }} className="flex gap-2 items-center"><Badge tone={e.status === "won" ? "ok" : "muted"}>{e.status}</Badge><select name="p.status" aria-label={`Status of ${e.number}`} defaultValue={e.status} className={`${INPUT} w-36 sm:min-w-28`}>{STATUSES.map((s) => <option key={s} value={s} className="bg-gray-900">{s}</option>)}</select><button data-bm="ghost" className={BTN_QUIET}>Save</button></Do>])} /> : <Empty>{status ? `No enquiry has the status ${status}. ` : "No enquiries yet. "}They appear here the moment a visitor sends the form.</Empty>}</Card>
  </>)
}
