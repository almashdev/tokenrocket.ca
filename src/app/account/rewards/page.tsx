import { BOX, H1, H2 } from "@/features/account/ui"
import { env } from "@/lib/env"
import { money } from "@/lib/money"
import { shortWhen } from "@/lib/dates"
import { readClient, requireClient } from "@/server/client-session"

interface R { code: string | null; active: boolean; reward_bp: number; sent: number; won: number; rewards: Array<{ id: string; project: string; currency: string; amount_cents: number; status: string; created_at: string; paid_at: string | null }> }

// A client's own referral link, how many teams it sent us, and the rewards recorded. A reward is sent by hand and the page says when.
export default async function Rewards() {
  const c = await requireClient("/account/rewards")
  const r = await readClient<R>(c, "referral")
  const link = r.code ? `${env.appUrl}/r/${r.code}` : "The link is made when the client opens this page."
  return (<>
    <h1 className={H1}>Rewards</h1>
    <section className={BOX} aria-labelledby="link"><h2 id="link" className={H2}>Your referral link</h2>
      <p className="font-mono text-sm text-white/80">Know a team that needs a launch plan? Send them your link. {r.reward_bp ? `When they become a client and pay, you earn ${(r.reward_bp / 100).toFixed(r.reward_bp % 100 ? 2 : 0)}% of what they pay.` : "We are setting your reward rate. The link already counts the teams you send."}</p>
      <p className="font-mono text-sm text-white break-all select-all" data-testid="referral-link">{link}</p>
      <p className="font-mono text-sm text-white/70">Teams sent: {r.sent}. Became clients: {r.won}.{!r.active && " Your link is switched off. Write to us to turn it on."}</p>
    </section>
    <section className={BOX} aria-labelledby="earned"><h2 id="earned" className={H2}>Your rewards</h2>
      {r.rewards.length ? <ul className="space-y-2 font-mono text-sm text-white/80">{r.rewards.map((x) => <li key={x.id}>{x.project}: {money(x.amount_cents, x.currency)}, {x.status === "paid" ? `sent ${shortWhen(x.paid_at)}` : "recorded, we send it by hand and email you"}</li>)}</ul> : <p className="font-mono text-sm text-white/60">No reward yet. It appears here when a team you sent us pays.</p>}
    </section>
  </>)
}
