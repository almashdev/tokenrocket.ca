import { Card, Empty, Table, when } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

export default async function Audit() {
  const r = await door<{ rows: Array<{ id: number; at: string; actor: string; action: string; subject: string | null }> }>("admin_read", "audit", { limit: 200 })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Audit log</h1>
    <Card>{r.rows.length ? <Table head={["When", "Who", "Action", "About"]} rows={r.rows.map((a) => [when(a.at), a.actor, a.action.replace(/_/g, " "), a.subject])} /> : <Empty>Nothing recorded yet.</Empty>}</Card>
  </>)
}
