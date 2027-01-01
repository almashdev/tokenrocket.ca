import { cache } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { BTN, BTN_QUIET, Card, Do, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"
import { KINDS } from "@/features/company-documents/kinds"

interface Doc { id: string; kind: string; title: string; notes: string | null; current_version: number; archived_at: string | null; versions: Array<{ version: number; bytes: number; sha256: string; note: string | null; uploaded_by: string | null; created_at: string }> }

const UUID = /^[0-9a-f-]{36}$/
const read = cache((id: string) => door<Doc>("admin_read", "company_documents", { id }).catch(() => null))
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return { title: (UUID.test(id) ? (await read(id))?.title : null) ?? "Company document" }
}
export default async function CompanyDocument({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const d = await read(id)
  if (!d) notFound()
  const back = `/admin/company-documents/${id}`
  return (<>
    <p className="text-sm font-mono"><Link href="/admin/company-documents" className="underline text-white/70">All documents</Link></p>
    <h1 className="text-2xl font-sans font-extrabold text-white">{d.title}</h1>
    <Notice q={await searchParams} />
    <Card title="Details">
      <Do admin name="company_document_set" back={back} params={{ id }} className="space-y-2">
        <label className="block text-sm font-mono text-white/70">Title<input name="p.title" defaultValue={d.title} required minLength={2} maxLength={160} className={INPUT} /></label>
        <label className="block text-sm font-mono text-white/70">Kind<select name="p.kind" defaultValue={d.kind} className={INPUT}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="block text-sm font-mono text-white/70">Notes<textarea name="p.notes" rows={2} maxLength={1000} defaultValue={d.notes ?? ""} className={`${INPUT} py-2`} /></label>
        <button data-bm="primary" className={BTN}>Save details</button>
      </Do>
      <Do admin name="company_document_set" back={back} params={{ id, archived: d.archived_at ? "false" : "true" }}>
        <button data-bm="ghost" className={BTN_QUIET}>{d.archived_at ? "Restore this document" : "Archive this document"}</button>
      </Do>
    </Card>
    {!d.archived_at && <Card title={`Upload version ${d.current_version + 1}`}>
      <form method="post" action="/api/admin/company-documents" encType="multipart/form-data" className="space-y-2">
        <input type="hidden" name="id" value={id} />
        <label className="block text-sm font-mono text-white/70">What changed (optional)<input name="note" maxLength={500} className={INPUT} /></label>
        <label className="block text-sm font-mono text-white/70">PDF file, up to 20 MB<input name="file" type="file" accept="application/pdf" required className={`${INPUT} py-2`} /></label>
        <button data-bm="primary" className={BTN}>Upload new version</button>
      </form>
    </Card>}
    <Card title="Versions">
      <Table head={["Version", "Added", "By", "Size", "What changed", ""]} rows={d.versions.map((v) => [`v${v.version}`, when(v.created_at), v.uploaded_by ?? "", `${Math.max(1, Math.round(v.bytes / 1024))} KB`, v.note ?? "", <a key={v.version} href={`/admin/company-documents/file?id=${id}&v=${v.version}`} className="underline">Download</a>])} />
    </Card>
  </>)
}
