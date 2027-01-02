import { BOX, H1, UPDATE } from "@/features/account/ui"
import { longDate } from "@/lib/money"
import { readClient, requireClient } from "@/server/client-session"

// Every update we sent about the client's projects, newest first: the same moments as the emails.
export default async function Updates() {
  const c = await requireClient("/account/updates")
  const h = await readClient<{ updates: Array<{ code: string; at: string; vars: Record<string, unknown> }> }>(c, "home")
  return (<>
    <h1 className={H1}>Updates</h1>
    <section className={BOX}>{h.updates.length ? <ol className="space-y-2 font-mono text-sm">{h.updates.map((u, i) => (
      <li key={i} className="border-b border-white/5 pb-2"><span className="text-white/65">{longDate(u.at)}</span><p className="text-white/90">{UPDATE[u.code]?.(u.vars) ?? "An update on your project."}{u.vars.number ? ` (${String(u.vars.number)})` : ""}</p></li>))}</ol>
      : <p className="font-mono text-sm text-white/60">Nothing yet. Each step of your project shows here and arrives by email.</p>}</section>
  </>)
}
