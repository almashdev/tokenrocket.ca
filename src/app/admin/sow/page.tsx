import { BTN, Card, Do, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Statement of work" }

// The statement of work clients sign. Publishing makes a new version for proposals sent from now on; a signed
// statement keeps the exact text it was signed with. Fields in double braces are filled from each proposal.
export default async function Sow({ searchParams }: { searchParams: Q }) {
  const [a, q] = await Promise.all([door<{ title?: string; version?: number; body?: string; versions: Array<{ version: number; published_at: string }> }>("admin_read", "sow"), searchParams])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Statement of work</h1>
    <Notice q={q} />
    <Card title={`Current wording, version ${a.version ?? 1}`}>
      <p className="text-sm font-mono text-white/60">Start a line with # for the title, ## for a heading, - for a list item. Have counsel review any change.</p>
      <details className="text-sm font-mono text-white/60"><summary className="cursor-pointer underline min-h-11 flex items-center">Fields you can use</summary>number, provider, client_name, client_company, project_name, date, summary, lines, milestones, subtotal, tax, total, deposit, deposit_pct, balance_days, cancel_pct</details>
      <Do admin name="sow_publish" back="/admin/sow" className="space-y-2">
        <label className="block text-sm font-mono text-white/70">Title<input name="p.title" defaultValue={a.title ?? "Statement of work"} className={INPUT} /></label>
        <label className="block text-sm font-mono text-white/70">Text<textarea name="p.body" rows={24} defaultValue={a.body ?? ""} className={`${INPUT} py-2`} /></label>
        <button data-bm="primary" className={BTN}>Publish a new version</button>
      </Do>
    </Card>
    <Card title="Versions"><Table head={["Version", "Published"]} rows={a.versions.map((v) => [String(v.version), when(v.published_at)])} /></Card>
  </>)
}
