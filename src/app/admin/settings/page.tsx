import "@almash/kit/learn/learn.css"
import { AdminEmailRules, type EmailRuleRow } from "@almash/kit/ui"
import { rpc } from "@/lib/db/repo"
import { emailRuleSet } from "@/server/actions/heal"
import { BTN_QUIET, Card, Do, INPUT, Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door, requireStaff } from "@/server/staff-session"

interface Row { key: string; value: unknown; grp: string; label: string; is_public: boolean }
// Everything an Admin may change without a deploy. Each change keeps its kind (text, number, list) and is audited.
export default async function Settings({ searchParams }: { searchParams: Q }) {
  const me = await requireStaff(true)
  const [r, emailRules] = await Promise.all([door<{ rows: Row[] }>("admin_read", "settings"), rpc<EmailRuleRow[]>("admin_email_rules_read", { p_by: me.id })])
  const groups = [...new Set(r.rows.map((x) => x.grp))]
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Settings</h1>
    <Notice q={await searchParams} />
    <div className="lr-dark"><AdminEmailRules rows={emailRules} set={emailRuleSet} /></div>
    {groups.map((g) => (
      <Card key={g} title={g.charAt(0).toUpperCase() + g.slice(1)}>
        {r.rows.filter((x) => x.grp === g).map((x) => (
          <Do key={x.key} admin name="setting_set" back="/admin/settings" params={{ key: x.key }} className="grid md:grid-cols-[1fr_1.4fr_auto] gap-2 items-start border-t border-white/5 pt-3">
            <label htmlFor={x.key} className="text-sm font-mono text-white/75">{x.label}{x.is_public && <span className="block text-white/40">shown on the site</span>}</label>
            {typeof x.value === "string" || typeof x.value === "number" || typeof x.value === "boolean"
              ? <input id={x.key} name="p.value:json" defaultValue={JSON.stringify(x.value)} className={INPUT} />
              : <textarea id={x.key} name="p.value:json" rows={3} defaultValue={JSON.stringify(x.value, null, 1)} className={INPUT} />}
            <button data-bm="ghost" className={BTN_QUIET}>Save</button>
          </Do>))}
        <p className="text-xs font-mono text-white/40">Text is written in double quotes, numbers plain, lists in square brackets.</p>
      </Card>))}
  </>)
}
