import { Badge, Card, Empty, Table, when } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

export const metadata = { title: "Team" }

export default async function Team() {
  const r = await door<{ rows: Array<{ id: string; name: string; role: string; owner: boolean; active: boolean; last_sign_in_at: string | null }> }>("admin_read", "staff")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Team</h1>
    <Card><p className="text-sm font-mono text-white/60">People and roles are managed at the Almash hub. Suspending someone there ends their access here at once.</p>
      {r.rows.length ? <Table head={["Name", "Role", "Status", "Last sign-in"]} rows={r.rows.map((p) => [p.name, `${p.role}${p.owner ? " (owner)" : ""}`, <Badge key="s" tone={p.active ? "ok" : "muted"}>{p.active ? "active" : "suspended"}</Badge>, when(p.last_sign_in_at)])} /> : <Empty>Nobody has signed in yet.</Empty>}</Card>
  </>)
}
