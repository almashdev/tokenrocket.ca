import { TIER_LABEL, type AlertRule, type AlertTier } from "@almash/kit/alerts"
import { BTN_QUIET, Card, Do, INPUT, Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Alert rules" }

const ROLES = ["admin", "sales", "delivery", "finance"]
// Which alerts are raised, how loud, and for which roles. Each person sets their own quiet hours on Staff > Alerts.
export default async function AlertRules({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: AlertRule[] }>("admin_read", "alert_rules")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Alert rules</h1>
    <Notice q={await searchParams} />
    <Card title="Staff alerts">
      <p className="text-sm font-mono text-white/70">Urgent alerts show at once, even in a person{"'"}s quiet hours. Ordinary alerts wait until their quiet hours end. Every change is in the audit log.</p>
      {r.rows.map((x) => (
        <Do key={x.rule} admin name="alert_rule_save" back="/admin/alerts" params={{ rule: x.rule }} className="grid md:grid-cols-[1.4fr_auto_1fr_1.6fr_auto] gap-3 items-center border-t border-white/5 pt-3">
          <div className="text-sm font-mono text-white/85">{x.label}{x.hint && <span className="block text-white/50">{x.hint}</span>}</div>
          <label className="flex items-center gap-2 text-sm font-mono text-white/80 min-h-10"><input type="checkbox" role="switch" className="switch" name="p.enabled" defaultChecked={x.enabled} disabled={x.fixed} />{x.fixed && <input type="hidden" name="p.enabled" value="on" />}On</label>
          <label className="text-xs font-mono text-white/50">How loud<select name="p.tier" defaultValue={x.tier} disabled={x.fixed} className={INPUT}>{(Object.keys(TIER_LABEL) as AlertTier[]).map((t) => <option key={t} value={t} className="bg-gray-900">{TIER_LABEL[t]}</option>)}</select>{x.fixed && <input type="hidden" name="p.tier" value={x.tier} />}</label>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1"><legend className="text-xs font-mono text-white/50">Who is alerted</legend>{ROLES.map((role) => <label key={role} className="flex items-center gap-2 text-sm font-mono text-white/80 min-h-10 capitalize"><input type="checkbox" name="p.who" value={role} defaultChecked={x.who.includes(role)} className="size-4 accent-red-600" />{role}</label>)}</fieldset>
          <button data-bm="ghost" className={BTN_QUIET}>Save</button>
        </Do>))}
    </Card>
  </>)
}
