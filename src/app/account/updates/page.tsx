import { BOX, H1, UPDATE } from "@/features/account/ui"
import { rpc } from "@/lib/db/repo"
import { longDate } from "@/lib/money"
import { requireClient } from "@/server/client-session"

// Every update we sent about the client's projects, newest first: the same moments as the emails (and texts).
export default async function Updates() {
  const c = await requireClient("/account/updates")
  const h = await rpc<{ updates: Array<{ code: string; at: string; vars: Record<string, unknown> }> }>("client_home", { p_client: c.id })
  return (<>
    <h1 className={H1}>Updates</h1>
    <section className={BOX}>{h.updates.length ? <ol className="space-y-2 font-mono text-sm">{h.updates.map((u, i) => (
      <li key={i} className="border-b border-white/5 pb-2"><span className="text-white/50">{longDate(u.at)}</span><p className="text-white/90">{UPDATE[u.code]?.(u.vars) ?? "An update on your project."}{u.vars.number ? ` (${String(u.vars.number)})` : ""}</p></li>))}</ol>
      : <p className="font-mono text-sm text-white/60">Nothing yet. Each step of your project shows here and arrives by email.</p>}</section>
  </>)
}
