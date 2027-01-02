import { BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Redirects" }

interface Row { from: string; to: string; code: number; created_at: string }
// Old addresses that should lead to a current page. The database refuses chains, loops and redirects over a live page.
export default async function Redirects({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: Row[] }>("admin_read", "redirects")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Redirects</h1>
    <Notice q={await searchParams} />
    <Card title="Add or change a redirect">
      <Do admin name="redirect_save" back="/admin/redirects" className="grid md:grid-cols-[1fr_1fr_auto_auto] gap-3 items-end">
        <label className="text-xs font-mono text-white/65">Old address<input name="p.from" required maxLength={200} pattern="/[a-z0-9\/_\-]+" placeholder="/old-page" className={INPUT} /></label>
        <label className="text-xs font-mono text-white/65">Goes to<input name="p.to" required maxLength={200} pattern="/[a-z0-9\/_#\-]*" placeholder="/services" className={INPUT} /></label>
        <label className="text-xs font-mono text-white/65">Kind<select name="p.code:int" defaultValue="301" className={INPUT}><option value="301" className="bg-gray-900">Permanent (301)</option><option value="302" className="bg-gray-900">Temporary (302)</option></select></label>
        <button data-bm="primary" className={BTN}>Save redirect</button>
      </Do>
      <p className="text-xs font-mono text-white/65">A new redirect starts working within five minutes. Saving an old address that is already listed changes where it goes.</p>
    </Card>
    <Card title={`Redirects (${r.rows.length})`}>
      {r.rows.length ? <Table head={["Old address", "Goes to", "Kind", "Added", ""]} rows={r.rows.map((x) => [x.from, x.to, x.code === 301 ? "Permanent" : "Temporary", when(x.created_at),
        <Do key="d" admin name="redirect_delete" back="/admin/redirects" params={{ from: x.from }}><button data-bm="ghost" className={BTN_QUIET} aria-label={`Remove the redirect from ${x.from}`}>Remove</button></Do>])} /> : <Empty>No redirects yet.</Empty>}
    </Card>
  </>)
}
