import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Referrals" }

interface Ref { money: boolean; default_client_bp: number
  partners: Array<{ id: string; code: string; kind: string; name: string; email: string | null; reward_bp: number; active: boolean; sent: number; won: number; owed_cents: number | null; paid_cents: number | null }>
  ready: Array<{ project_id: string; number: string; project: string; partner: string; reward_bp: number; paid_cents: number; currency: string }>
  rewards: Array<{ id: string; partner: string; project: string; number: string; currency: string; base_cents: number; reward_bp: number; amount_cents: number; status: string; created_at: string; paid_at: string | null; pay_note: string | null }> }
const pct = (bp: number) => `${(bp / 100).toFixed(bp % 100 ? 2 : 0)}%`

// People who send us projects: clients with their own link and outside partners. Sales adds partners and sees how many leads
// each sent; Finance and Admin record a reward once the referred client has paid, and mark it sent (the transfer itself is done by hand).
export default async function Referrals({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<Ref>("staff_read", "referrals"), searchParams])
  const role = (await door<{ role: string }>("staff_read", "whoami")).role, admin = role === "admin", sells = admin || role === "sales"
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Referrals</h1>
    <Notice q={q} />
    <Card title={sells ? "Add a referral partner" : "Referral partners"}>
      {!sells ? <p className="text-sm font-mono text-white/70">Sales or an Admin adds a partner.</p> : <Do name="referral_partner_add" back="/staff/referrals" className="grid md:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
        <label className="text-xs font-mono text-white/65">Name<input name="p.name" required minLength={2} maxLength={120} className={INPUT} /></label>
        <label className="text-xs font-mono text-white/65">Email (to tell them about rewards)<input type="email" name="p.email" className={INPUT} /></label>
        {admin ? <label className="text-xs font-mono text-white/65">Reward, percent of what the client pays<input name="p.reward_bp:percent" type="number" min={0} max={30} step={0.5} defaultValue={0} className={INPUT} /></label> : <span />}
        <button data-bm="primary" className={BTN}>Add partner</button>
      </Do>}
      <p className="text-sm font-mono text-white/60">A client gets their own link automatically on Account &gt; Rewards at {r.default_client_bp ? pct(r.default_client_bp) : "no reward yet (set it in Settings, Referrals and reviews)"}. Share a partner link as tokenrocket.ca/r/CODE.</p>
    </Card>
    <Card title="Partners and clients who refer">
      {r.partners.length ? <Table head={["Name", "Link code", "Kind", "Reward", "Leads sent", "Won", ...(r.money ? ["Owed", "Paid"] : []), ""]} rows={r.partners.map((p) => [
        <span key="n">{p.name}{p.email && <span className="block text-white/65">{p.email}</span>}{!p.active && <Badge tone="warm">off</Badge>}</span>, <CopyText key="c" value={`tokenrocket.ca/r/${p.code}`} label="link">{p.code}</CopyText>, p.kind === "client" ? "Client" : "Partner", p.reward_bp ? pct(p.reward_bp) : "none", p.sent, p.won,
        ...(r.money ? [money(p.owed_cents ?? 0, "usd").replace("USD ", ""), money(p.paid_cents ?? 0, "usd").replace("USD ", "")] : []),
        admin ? <Do key="a" admin name="referral_partner_set" back="/staff/referrals" params={{ id: p.id, active: p.active ? "false" : "true" }}><button data-bm="ghost" className={BTN_QUIET}>{p.active ? "Turn off" : "Turn on"}</button></Do> : ""])} /> : <Empty>No partner yet.</Empty>}
    </Card>
    {r.money && <>
      <Card title="Ready for a reward">
        <p className="text-sm font-mono text-white/60">Referred projects whose client has paid. The reward is the partner{"'"}s rate times what the client has paid so far.</p>
        {r.ready.length ? <Table head={["Project", "Partner", "Paid so far", "Rate", ""]} rows={r.ready.map((x) => [`${x.number} ${x.project}`, x.partner, money(x.paid_cents, x.currency), x.reward_bp ? pct(x.reward_bp) : "none: an Admin sets it", <Do key="a" name="referral_reward_add" back="/staff/referrals" params={{ project_id: x.project_id }}><button data-bm="primary" className={BTN} disabled={!x.reward_bp}>Record reward</button></Do>])} /> : <Empty>Nothing waits for a reward.</Empty>}
      </Card>
      <Card title="Rewards">
        {r.rewards.length ? <Table head={["Recorded", "Partner", "Project", "Reward", "Status", "Sent"]} ids={r.rewards.map((x) => x.id)} rows={r.rewards.map((x) => [when(x.created_at), x.partner, `${x.number} ${x.project}`, `${money(x.amount_cents, x.currency)} (${pct(x.reward_bp)} of ${money(x.base_cents, x.currency)})`, <Badge key="s" tone={x.status === "paid" ? "ok" : x.status === "owed" ? "warm" : "muted"}>{x.status}</Badge>,
          x.status === "owed" ? <Do key="p" name="referral_reward_decide" back="/staff/referrals" params={{ id: x.id, to: "paid" }} className="flex flex-wrap gap-2"><input name="p.note" required minLength={3} maxLength={500} aria-label="How it was sent" placeholder="How and when it was sent" className={`${INPUT} w-56`} /><button data-bm="primary" className={BTN}>Mark sent</button></Do> : x.paid_at ? <span key="n">{when(x.paid_at)}<span className="block text-white/65">{x.pay_note}</span></span> : ""])} /> : <Empty>No reward recorded yet.</Empty>}
      </Card></>}
  </>)
}
