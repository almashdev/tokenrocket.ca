import { Badge, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { roleName, secondRoles, type TeamRow } from "@/features/portal/menu"
import { door } from "@/server/staff-session"

export const metadata = { title: "Team" }

export default async function Team({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: TeamRow[] }>("admin_read", "staff")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Team</h1>
    <Notice q={await searchParams} />
    <Card><p className="text-sm font-sans text-white/70">People and their main role are managed at the Almash hub. Suspending someone there ends their access here at once. You can add a second role: the person then works in one of the two at a time and switches under their name in the menu.</p>
      {r.rows.length ? <Table head={["Name", "Role", "Second role", "Status", "Last sign-in"]} ids={r.rows.map((p) => p.id)} rows={r.rows.map((p) => {
        const can = secondRoles(p)
        return [p.name, `${roleName(p.role)}${p.owner ? " (owner)" : ""}${p.extra && p.now === p.extra ? `, now in ${roleName(p.extra)}` : ""}`,
          can.length ? <Do key="r" admin name="staff_role_set" back="/admin/team" params={{ id: p.id }} className="flex items-center gap-2"><select name="p.role" defaultValue={p.extra ?? ""} aria-label={`Second role of ${p.name}`} className={`${INPUT} min-w-28`}>{[["", "None"], ...can].map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select><button data-bm="ghost" className={BTN_QUIET}>Save</button></Do> : "",
          <Badge key="s" tone={p.active ? "ok" : "muted"}>{p.active ? "active" : "suspended"}</Badge>, when(p.last_sign_in_at)]
      })} /> : <Empty>Nobody has signed in yet.</Empty>}</Card>
  </>)
}
