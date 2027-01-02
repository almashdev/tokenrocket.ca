import { auditQuiet, auditWho, auditWords } from "@almash/kit/audit"
import { Card, Empty, FindIn, Table, matches, when } from "@/features/portal/ui"
import { INBOX_WORDS } from "@/features/inbox/audit"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Audit log" }

export default async function Audit({ searchParams }: { searchParams: Q }) {
  const { q } = await searchParams
  const r = await door<{ rows: Array<{ id: number; at: string; actor: string; action: string; subject: string | null }> }>("admin_read", "audit", { limit: 200 })
  const rows = r.rows.filter((a) => !auditQuiet(a.action, a.subject)).map((a) => ({ ...a, who: auditWho(a.actor), ...auditWords(a.action, a.subject, INBOX_WORDS) })).filter((a) => matches(q, a.who, a.what, a.on))
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Audit log</h1>
    <FindIn action="/admin/audit" q={q} label="Find in the last 200" />
    <Card>{rows.length ? <Table list={{ find: false }} head={["When", "Who", "Action", "About"]} rows={rows.map((a) => [when(a.at), a.who, a.what, a.on])} /> : <Empty>{q ? "Nothing matches." : "Nothing recorded yet."}</Empty>}</Card>
  </>)
}
