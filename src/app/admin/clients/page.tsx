import { Badge, BTN_QUIET, Card, Do, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

interface C { id: string; name: string; email: string; company: string | null; created_at: string; activated_at: string | null; last_sign_in_at: string | null; delete_asked_at: string | null; closed_at: string | null; terms_version: string | null; terms_accepted_at: string | null; terms_current: boolean; projects: number }
// Client accounts: who has one, who asked to close theirs. Closing ends access at once; invoices and signed
// statements stay as records.
export default async function Clients({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<{ rows: C[] }>("admin_read", "clients", { limit: 200 }), searchParams])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Clients</h1>
    <Notice q={q} />
    <Card>{r.rows.length ? <Table head={["Client", "Email", "Projects", "Account", "Terms", "Last sign-in", ""]} rows={r.rows.map((c) => [`${c.name}${c.company ? `, ${c.company}` : ""}`, c.email, String(c.projects),
      <span key="s">{c.closed_at ? <Badge>closed</Badge> : c.activated_at ? <Badge tone="ok">open</Badge> : <Badge>proposal only</Badge>}{c.delete_asked_at && !c.closed_at && <> <Badge tone="hot">asked to close</Badge></>}</span>,
      <span key="t">{c.terms_version ? <>{c.terms_current ? <Badge tone="ok">current</Badge> : <Badge>older version</Badge>} {c.terms_version}, {when(c.terms_accepted_at)}</> : "not accepted yet"}</span>, when(c.last_sign_in_at),
      !c.closed_at ? <Do key="x" admin name="client_close" back="/admin/clients" params={{ id: c.id }}><button data-bm="ghost" className={BTN_QUIET}>Close the account</button></Do> : null])} /> : <Empty>No client accounts yet.</Empty>}</Card>
  </>)
}
