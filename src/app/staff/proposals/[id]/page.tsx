import { cache } from "react"
import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { staffStartLine } from "@/lib/start-by"
import { saveProposal, sendProposal } from "@/server/actions/projects"
import { doorRecord } from "@/server/staff-session"

interface Item { id: string; service_slug: string | null; kind: string; name: string; detail: string | null; usd_cents: number | null; cad_cents: number | null; weeks: number | null }
interface Prop { id: string; status: string; version: number; currency: string; canadian: boolean; summary: string | null; weeks: number | null; deposit_pct: number; subtotal_cents: number; tax_cents: number; total_cents: number
  sent_at: string | null; expires_at: string | null; accepted_at: string | null; created_by_name: string | null; project_id: string | null; start_by?: string | null; launch_on?: string | null
  lines: Array<{ price_item_id: string | null; name: string; detail: string | null; qty: number; unit_cents: number; amount_cents: number }>; milestones: Array<{ title: string; week: number }> }
interface Ed { enquiry: { id: string; number: string; status: string; project_name: string; services: string[]; budget_band: string | null; chain: string | null; timeline: string | null; lead_id: string | null; assignee_name: string | null }
  client: { name: string | null; email: string | null; country: string | null }; proposals: Prop[]; prices: Item[]; defaults: { deposit_pct: number; canadian: boolean; tax_bp_ca: number; valid_days: number } }
const read = cache((id: string) => doorRecord<Ed>("proposal_editor", "enquiry_id", id))
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const e = await read((await params).id).catch(() => null)
  return { title: e ? `Proposal for ${e.enquiry.project_name}` : "Proposal" }
}
const ROWS = 8

// One proposal per enquiry (Sales or an Admin): lines from the price list or written for the project, milestones,
// the deposit. Save as a draft, then send: the client accepts, signs and pays on one page.
export default async function ProposalEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const e = await read(id)
  const live = e.proposals.find((p) => ["draft", "sent", "accepted"].includes(p.status)) ?? null
  const draft = live?.status === "draft" ? live : null
  const back = `/staff/proposals/${id}`
  const startLine = live ? staffStartLine(live) : null
  const cur = draft?.currency ?? (e.defaults.canadian ? "cad" : "usd")
  return (<>
    <p className="text-sm font-mono text-white/50">{e.enquiry.lead_id ? <Link href={`/staff/leads/${e.enquiry.lead_id}`} className="underline">Lead</Link> : "Lead"} / {e.enquiry.number}</p>
    <h1 className="text-2xl font-sans font-extrabold text-white">Proposal for {e.enquiry.project_name}</h1>
    <Notice q={q} />
    <Card title="The enquiry"><Facts rows={[["Client", e.client.name], ["Country", e.client.country], ["Budget", e.enquiry.budget_band], ["Chain", e.enquiry.chain], ["Timeline", e.enquiry.timeline], ["Services", e.enquiry.services.join(", ")], ["Owner", e.enquiry.assignee_name ?? "Open pool"]]} /></Card>
    {live && live.status !== "draft" && <Card title={`Proposal v${live.version}`} action={<Badge tone={live.status === "accepted" ? "ok" : "warm"}>{live.status}</Badge>}>
      <p className="text-sm font-mono text-white/80">Total {money(live.total_cents, live.currency)}{live.tax_cents > 0 ? " with HST" : ""}. Sent {when(live.sent_at)}{live.status === "sent" ? `, open until ${when(live.expires_at)}` : ""}{live.accepted_at ? `, accepted ${when(live.accepted_at)}` : ""}</p>
      {startLine && <p className="text-sm font-mono text-amber-300" data-testid="start-by">{startLine}</p>}
      {live.project_id && <Link href={`/staff/projects/${live.project_id}`} data-bm="primary" className={BTN}>Open the project</Link>}
      {live.status === "sent" && <Do name="proposal_withdraw" back={back} params={{ id: live.id }} className="flex flex-wrap gap-2 items-end">
        <label className="text-sm font-mono text-white/70 flex-1 min-w-60">Why (the client sees it)<input name="p.reason" className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Withdraw the proposal</button></Do>}
    </Card>}
    {(!live || draft) && <Card title={draft ? `Draft v${draft.version}` : "Write the proposal"}>
      <form action={saveProposal} className="space-y-4">
        <input type="hidden" name="enquiry_id" value={id} />
        <label className="block text-sm font-mono text-white/70">What we will do (the client reads this first)<textarea name="summary" rows={4} defaultValue={draft?.summary ?? ""} className={`${INPUT} py-2`} /></label>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-sm font-mono text-white/70">Currency<select name="currency" defaultValue={cur} className={INPUT}><option value="usd" className="bg-gray-900">USD</option><option value="cad" className="bg-gray-900">CAD</option></select></label>
          <label className="text-sm font-mono text-white/70">Deposit percent<input name="deposit_pct" inputMode="numeric" defaultValue={String(draft?.deposit_pct ?? e.defaults.deposit_pct)} className={INPUT} /></label>
          <label className="text-sm font-mono text-white/70">Weeks in all<input name="weeks" inputMode="numeric" defaultValue={draft?.weeks ? String(draft.weeks) : ""} className={INPUT} /></label>
          <label className="text-sm font-mono text-white/70 flex items-center gap-2 pt-6"><input type="checkbox" role="switch" className="switch" name="canadian" defaultChecked={draft?.canadian ?? e.defaults.canadian} /><span>Canadian client</span><span className="text-white/50">HST {e.defaults.tax_bp_ca / 100} percent</span></label>
        </div>
        <fieldset className="space-y-2"><legend className="text-sm font-sans font-bold text-white">Lines: pick from the price list, or write a name and a price</legend>
          {e.prices.length === 0 && <p className="text-sm font-mono text-amber-300">The price list is empty. An Admin adds our real prices in Admin, Prices; until then write each line by hand.</p>}
          {Array.from({ length: ROWS }, (_, i) => { const l = draft?.lines[i]; return (
            <div key={i} className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_4rem]">
              <select name={`line_item_${i}`} defaultValue={l?.price_item_id ?? ""} aria-label={`Line ${i + 1} from the price list`} className={INPUT}><option value="" className="bg-gray-900">Written line</option>
                {e.prices.map((p) => <option key={p.id} value={p.id} className="bg-gray-900">{p.name} ({p.kind}{p.usd_cents ? `, ${money(p.usd_cents, "usd")}` : ""}{p.cad_cents ? `, ${money(p.cad_cents, "cad")}` : ""})</option>)}</select>
              <input name={`line_name_${i}`} defaultValue={l && !l.price_item_id ? l.name : ""} aria-label={`Line ${i + 1} name`} placeholder="Written line name" className={INPUT} />
              <input name={`line_amount_${i}`} defaultValue={l && !l.price_item_id ? String(l.unit_cents / 100) : ""} aria-label={`Line ${i + 1} price`} placeholder="Price" inputMode="decimal" className={INPUT} />
              <input name={`line_qty_${i}`} defaultValue={String(l?.qty ?? 1)} aria-label={`Line ${i + 1} quantity`} inputMode="numeric" className={INPUT} />
            </div>) })}
        </fieldset>
        <fieldset className="space-y-2"><legend className="text-sm font-sans font-bold text-white">Milestones (week counted from the deposit)</legend>
          {Array.from({ length: 6 }, (_, i) => { const m = draft?.milestones[i]; return (
            <div key={i} className="grid gap-2 grid-cols-[1fr_6rem]"><input name={`ms_title_${i}`} defaultValue={m?.title ?? ""} aria-label={`Milestone ${i + 1}`} className={INPUT} />
              <input name={`ms_week_${i}`} defaultValue={m ? String(m.week) : ""} aria-label={`Milestone ${i + 1} week`} inputMode="numeric" placeholder="Week" className={INPUT} /></div>) })}
        </fieldset>
        <button data-bm="primary" className={BTN} data-guide="proposal-save">Save the draft</button>
      </form>
      {draft && <div className="space-y-2 border-t border-white/10 pt-3">
        <p className="text-sm font-mono text-white">Draft total: {money(draft.total_cents, draft.currency)} ({money(draft.subtotal_cents, draft.currency)}{draft.tax_cents > 0 ? ` plus ${money(draft.tax_cents, draft.currency)} HST` : ""}). Deposit {draft.deposit_pct} percent.</p>
        <form action={sendProposal}><input type="hidden" name="id" value={draft.id} /><input type="hidden" name="back" value={back} />
          <button data-bm="primary" className={BTN} data-guide="proposal-send">Send the proposal</button></form>
        <p className="text-xs font-mono text-white/50">It goes to {e.client.email ?? "the client"}.</p>
        <p className="text-xs font-mono text-white/50">The client has {e.defaults.valid_days} days to accept. They get one reminder before it closes; a closed proposal goes back to the lead.</p>
      </div>}
    </Card>}
    {e.proposals.filter((p) => ["expired", "withdrawn"].includes(p.status)).length > 0 && <Card title="Earlier proposals">
      <Table head={["Version", "Status", "Total", "Sent", ""]} rows={e.proposals.filter((p) => ["expired", "withdrawn"].includes(p.status)).map((p) => [`v${p.version}`, p.status, money(p.total_cents, p.currency), when(p.sent_at),
        !live ? <Do key="r" name="proposal_reopen" back={back} params={{ id: p.id }}><button data-bm="ghost" className={BTN_QUIET}>Reopen as a new draft</button></Do> : null])} /></Card>}
    {!e.proposals.length && !draft && <Empty>Nothing sent yet for this enquiry.</Empty>}
  </>)
}
