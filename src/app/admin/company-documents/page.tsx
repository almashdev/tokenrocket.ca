import Link from "next/link"
import { BTN, Card, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"
import { KINDS } from "@/features/company-documents/kinds"

export const metadata = { title: "Company documents" }


// The company's own PDFs, one row each, with a numbered version history. Admin only.
export default async function CompanyDocuments({ searchParams }: { searchParams: Q }) {
  const q = await searchParams
  const archived = q.status === "archived"
  const r = await door<{ documents: Array<{ id: string; kind: string; title: string; current_version: number; archived_at: string | null; updated_at: string }> }>("admin_read", "company_documents", { archived })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Company documents</h1>
    <Notice q={q} />
    <Card title="Add a document">
      <form method="post" action="/api/admin/company-documents" encType="multipart/form-data" className="space-y-2">
        <label className="block text-sm font-mono text-white/70">Title<input name="title" required minLength={2} maxLength={160} className={INPUT} /></label>
        <label className="block text-sm font-mono text-white/70">Kind<select name="kind" className={INPUT} defaultValue="other">{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="block text-sm font-mono text-white/70">Notes (optional)<textarea name="notes" rows={2} maxLength={1000} className={`${INPUT} py-2`} /></label>
        <label className="block text-sm font-mono text-white/70">PDF file, up to 20 MB<input name="file" type="file" accept="application/pdf" required className={`${INPUT} py-2`} /></label>
        <button data-bm="primary" className={BTN}>Upload</button>
      </form>
    </Card>
    <Card title={archived ? "All documents, archived too" : "Documents"} action={<Link href={archived ? "/admin/company-documents" : "/admin/company-documents?status=archived"} className="text-sm font-mono underline text-white/70">{archived ? "Hide archived" : "Show archived"}</Link>}>
      {r.documents.length === 0 ? <p className="text-sm font-mono text-white/60">No documents yet.</p> :
        <Table head={["Title", "Kind", "Version", "Updated", "Status"]} rows={r.documents.map((d) => [<Link key={d.id} href={`/admin/company-documents/${d.id}`} className="underline">{d.title}</Link>, KINDS.find(([k]) => k === d.kind)?.[1] ?? d.kind, `v${d.current_version}`, when(d.updated_at), d.archived_at ? "Archived" : "Current"])} />}
    </Card>
  </>)
}
