import { cache } from "react"
import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { staffStartLine } from "@/lib/start-by"
import { saveProposal, sendProposal, updateProposal } from "@/server/actions/projects"
import { missingIn } from "@/features/proposal/missing"
import { SignedElsewhere } from "@/features/proposal/SignedElsewhere"
import { torontoToday } from "@/lib/dates"
import { doorRecord, requireStaff } from "@/server/staff-session"

interface Item { id: string; service_slug: string | null; kind: string; name: string; detail: string | null; usd_cents: number | null; cad_cents: number | null; weeks: number | null }
interface Prop { id: string; status: string; version: number; currency: string; canadian: boolean; summary: string | null; weeks: number | null; deposit_pct: number; discount_cents: number; discount_code: string | null; subtotal_cents: number; tax_cents: number; total_cents: number
  sent_at: string | null; expires_at: string | null; accepted_at: string | null; created_by_name: string | null; project_id: string | null; start_by?: string | null; launch_on?: string | null; quiet: boolean | null; email_id: string | null
  lines: Array<{ price_item_id: string | null; name: string; detail: string | null; qty: number; unit_cents: number; amount_cents: number }>; milestones: Array<{ title: string; week: number }> }
interface Ed { enquiry: { id: string; may: boolean; number: string; status: string; project_name: string; services: string[]; budget_band: string | null; chain: string | null; timeline: string | null; lead_id: string | null; assignee_name: string | null }
  client: { name: string | null; email: string | null; country: string | null }; proposals: Prop[]; prices: Item[]; defaults: { deposit_pct: number; canadian: boolean; tax_bp_ca: number; valid_days: number } }
const read = cache((id: string) => doorRecord<Ed>("proposal_editor", "enquiry_id", id))
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const e = await read((await params).id).catch(() => null)
  return { title: e ? `Proposal for ${e.enquiry.project_name}` : "Proposal" }
}
const WRITES = "The person in Sales who holds the enquiry, or an Admin, writes and changes its proposal."
const Tell = () => <label className="text-sm font-mono text-white/70 flex items-center gap-2 min-h-11"><input type="hidden" name="p.tell" value="false" /><input type="checkbox" role="switch" className="switch" name="p.tell" value="true" defaultChecked />Email the client the new total</label>
const ROWS = 8, STEPS = 6

// One proposal per enquiry (Sales or an Admin): lines from the price list or written for the project, milestones,
// the deposit. Save as a draft, then send: the client accepts, signs and pays on one page.
export default async function ProposalEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const [{ id }, q, me] = await Promise.all([params, searchParams, requireStaff()])
  const e = await read(id), may = e.enquiry.may
  const live = e.proposals.find((p) => ["draft", "sent", "accepted"].includes(p.status)) ?? null
  const draft = live?.status === "draft" ? live : null
  const sent = live?.status === "sent" ? live : null, edit = draft ?? sent
  const back = `/staff/proposals/${id}`
  // a line keeps its price and its item, also when the price list dropped the item since
  const items = [...e.prices, ...(edit?.lines ?? []).filter((l) => l.price_item_id && !e.prices.some((p) => p.id === l.price_item_id)).map((l) => ({ id: l.price_item_id!, name: l.name, kind: "no longer in the list", usd_cents: null, cad_cents: null }))]
  const startLine = live ? staffStartLine(live) : null
  const missing = may && (!live || draft) ? missingIn(draft, e.client) : []
  const off = live?.discount_code ? ` (${money(live.subtotal_cents + live.discount_cents, live.currency)} minus ${money(live.discount_cents, live.currency)} with the code ${live.discount_code})` : ""
  const cur = edit?.currency ?? (e.defaults.canadian ? "cad" : "usd")
  return (<>
    <p className="text-sm font-mono text-white/65">{e.enquiry.lead_id ? <Link href={`/staff/leads/${e.enquiry.lead_id}`} className="underline">Lead</Link> : "Lead"} / {e.enquiry.number}</p>
    <h1 className="text-2xl font-sans font-extrabold text-white">Proposal for {e.enquiry.project_name}</h1>
    <Notice q={q} />
    <Card title="The enquiry"><Facts rows={[["Client", e.client.name], ["Country", e.client.country], ["Budget", e.enquiry.budget_band], ["Chain", e.enquiry.chain], ["Timeline", e.enquiry.timeline], ["Services", e.enquiry.services.join(", ")], ["Owner", e.enquiry.assignee_name ?? "Open pool"]]} /></Card>
    {live && live.status !== "draft" && <Card title={`Proposal v${live.version}`} action={<Badge tone={live.status === "accepted" ? "ok" : "warm"}>{live.status}</Badge>}>
      <p className="text-sm font-mono text-white/80">Total {money(live.total_cents, live.currency)}{live.tax_cents > 0 ? " with HST" : ""}{off}. Sent {when(live.sent_at)}{live.status === "sent" ? `, open until ${when(live.expires_at)}` : ""}{live.accepted_at ? `, accepted ${when(live.accepted_at)}` : ""}</p>
      {startLine && <p className="text-sm font-mono text-amber-300" data-testid="start-by">{startLine}</p>}
      {live.quiet && <div className="space-y-2 rounded-md border border-amber-400/40 bg-amber-400/10 p-3" data-testid="not-emailed"><p className="text-sm font-mono text-amber-100">The client was not emailed about this version. Their link shows it already.</p>
        {live.email_id && may && <Do name="notice_email" back={back} params={{ id: live.email_id }}><button data-bm="ghost" className={BTN_QUIET}>Email it now</button></Do>}</div>}
      <div className="flex flex-wrap gap-2">{live.project_id && <Link href={`/staff/projects/${live.project_id}`} data-bm="primary" className={BTN}>Open the project</Link>}
        {may && <Link href={`${back}/preview`} data-bm="ghost" className={BTN_QUIET}>See it as the client does</Link>}</div>
      {["sent", "expired"].includes(live.status) && me.role === "admin" && <SignedElsewhere proposalId={live.id} back={back} today={torontoToday()} />}
      {live.status === "sent" && may && <Do name="proposal_withdraw" back={back} params={{ id: live.id }} className="flex flex-wrap gap-2 items-end">
        <label className="text-sm font-mono text-white/70 flex-1 min-w-60">Why (the client sees it)<input name="p.reason" className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Withdraw the proposal</button></Do>}
    </Card>}
    {!may && (live ? <Card title="What it holds">
      {live.summary && <p className="text-sm font-mono text-white/80 whitespace-pre-line">{live.summary}</p>}
      <Facts rows={[...live.lines.map((l): [string, string] => [`${l.name}${l.qty > 1 ? ` x ${l.qty}` : ""}`, money(l.amount_cents, live.currency)]), ...(live.discount_code ? [[`Discount, code ${live.discount_code}`, `-${money(live.discount_cents, live.currency)}`] as [string, string]] : []), ["Total", money(live.total_cents, live.currency)], ...live.milestones.map((m): [string, string] => [`Week ${m.week}`, m.title])]} />
      <p className="text-sm font-mono text-white/60">{WRITES}</p></Card>
      : <p className="text-sm font-mono text-white/60">No proposal is open. {WRITES}</p>)}
    {may && (!live || edit) && <Card title={draft ? `Draft v${draft.version}` : sent ? "Change the proposal" : "Write the proposal"}>
      {missing.length > 0 && <div data-testid="missing" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 text-sm font-mono text-amber-100"><h3 className="font-sans font-bold text-white">What is still missing</h3>
        <ul>{missing.map((x) => <li key={x.field}><a href={x.field === "client" ? `/staff/leads/${e.enquiry.lead_id}` : `#${x.field}`} className="inline-flex items-center min-h-11 sm:min-h-8 underline">{x.text}</a></li>)}</ul></div>}
      {sent && <p className="text-sm font-mono text-white/80">Change and save: the same link shows the new version at once and the old total can no longer be accepted. Other lines keep their price. Open for {e.defaults.valid_days} more days.</p>}
      <form action={sent ? updateProposal : saveProposal} className="space-y-4">
        <input type="hidden" name="enquiry_id" value={id} />
        <label className="block text-sm font-mono text-white/70">What we will do (the client reads this first)<textarea id="summary" name="summary" rows={4} defaultValue={edit?.summary ?? ""} className={`${INPUT} py-2`} /></label>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-sm font-mono text-white/70">Currency<select name="currency" defaultValue={cur} className={INPUT}><option value="usd" className="bg-gray-900">USD</option><option value="cad" className="bg-gray-900">CAD</option></select></label>
          <label className="text-sm font-mono text-white/70">Deposit percent<input name="deposit_pct" inputMode="numeric" defaultValue={String(edit?.deposit_pct ?? e.defaults.deposit_pct)} className={INPUT} /></label>
          <label className="text-sm font-mono text-white/70">Weeks in all<input id="weeks" name="weeks" inputMode="numeric" defaultValue={edit?.weeks ? String(edit.weeks) : ""} className={INPUT} /></label>
          <label className="text-sm font-mono text-white/70 flex items-center gap-2 pt-6"><input type="checkbox" role="switch" className="switch" id="canadian" name="canadian" defaultChecked={edit?.canadian ?? e.defaults.canadian} /><span>Canadian client</span><span className="text-white/65">HST {e.defaults.tax_bp_ca / 100} percent</span></label>
        </div>
        <fieldset className="space-y-2"><legend className="text-sm font-sans font-bold text-white">Lines: pick from the price list, or write a name and a price</legend>
          {e.prices.length === 0 && <p className="text-sm font-mono text-amber-300">The price list is empty. An Admin adds our real prices in Admin, Prices; until then write each line by hand.</p>}
          {Array.from({ length: Math.max(ROWS, (edit?.lines.length ?? 0) + 1) }, (_, i) => { const l = edit?.lines[i]; return (
            <div key={i} className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_4rem]">
              <select name={`line_item_${i}`} defaultValue={l?.price_item_id ?? ""} aria-label={`Line ${i + 1} from the price list`} className={INPUT}><option value="" className="bg-gray-900">Written line</option>
                {items.map((p) => <option key={p.id} value={p.id} className="bg-gray-900">{p.name} ({p.kind}{p.usd_cents ? `, ${money(p.usd_cents, "usd")}` : ""}{p.cad_cents ? `, ${money(p.cad_cents, "cad")}` : ""})</option>)}</select>
              <input id={`line_name_${i}`} name={`line_name_${i}`} defaultValue={l && !l.price_item_id ? l.name : ""} aria-label={`Line ${i + 1} name`} placeholder="Written line name" className={INPUT} />
              <input name={`line_amount_${i}`} defaultValue={l && !l.price_item_id ? String(l.unit_cents / 100) : ""} aria-label={`Line ${i + 1} price`} placeholder="Price" inputMode="decimal" className={INPUT} />
              <input name={`line_qty_${i}`} defaultValue={String(l?.qty ?? 1)} aria-label={`Line ${i + 1} quantity`} inputMode="numeric" className={INPUT} />
              {l?.detail && !l.price_item_id && <input name={`line_detail_${i}`} defaultValue={l.detail} aria-label={`Line ${i + 1} detail`} className={`${INPUT} sm:col-span-4`} />}
            </div>) })}
        </fieldset>
        <fieldset className="space-y-2"><legend className="text-sm font-sans font-bold text-white">Milestones (week counted from the deposit)</legend>
          {Array.from({ length: Math.max(STEPS, (edit?.milestones.length ?? 0) + 1) }, (_, i) => { const m = edit?.milestones[i]; return (
            <div key={i} className="grid gap-2 grid-cols-[1fr_6rem]"><input id={`ms_title_${i}`} name={`ms_title_${i}`} defaultValue={m?.title ?? ""} aria-label={`Milestone ${i + 1}`} className={INPUT} />
              <input id={`ms_week_${i}`} name={`ms_week_${i}`} defaultValue={m ? String(m.week) : ""} aria-label={`Milestone ${i + 1} week`} inputMode="numeric" placeholder="Week" className={INPUT} /></div>) })}
        </fieldset>
        {sent ? <><label className="block text-sm font-mono text-white/70">Message to the client (goes in the email)<textarea name="message" rows={3} className={`${INPUT} py-2`} /></label>
          <label className="text-sm font-mono text-white/70 flex items-center gap-2 min-h-11 pt-10"><input type="checkbox" role="switch" className="switch" name="tell" defaultChecked />Tell the client by email</label>
          <button data-bm="primary" className={BTN} data-guide="proposal-update">Save the new version</button></>
          : <button data-bm="primary" className={BTN} data-guide="proposal-save">Save the draft</button>}
      </form>
      {draft && <div className="space-y-2 border-t border-white/10 pt-3">
        <p className="text-sm font-mono text-white">Draft total: {money(draft.total_cents, draft.currency)}{draft.tax_cents > 0 ? ` (${money(draft.subtotal_cents, draft.currency)} plus ${money(draft.tax_cents, draft.currency)} HST)` : ""}{off}. Deposit {draft.deposit_pct} percent.</p>
        <Link href={`${back}/preview`} data-bm="ghost" className={BTN_QUIET}>Preview what you saved</Link>
        <form action={sendProposal}><input type="hidden" name="id" value={draft.id} /><input type="hidden" name="back" value={back} />
          <button data-bm="primary" className={BTN} data-guide="proposal-send">Send the proposal</button></form>
        <p className="text-xs font-mono text-white/65">It goes to {e.client.email ?? "the client"}.</p>
        <p className="text-xs font-mono text-white/65">The client has {e.defaults.valid_days} days to accept. While it is open they get a reminder after 2, 5 and 10 days. A closed proposal goes back to the lead.</p>
      </div>}
    </Card>}
    {may && edit && <Card title="Discount code">
      {edit.discount_code ? <><p className="text-sm font-mono text-white/80">The code {edit.discount_code} takes {money(edit.discount_cents, edit.currency)} off.</p>
        <Do name="proposal_code" back={back} params={{ id: edit.id, do: "off" }} className="flex flex-wrap items-end gap-2">{sent && <Tell />}<button data-bm="ghost" className={BTN_QUIET}>Take the code off</button></Do></>
        : <Do name="proposal_code" back={back} params={{ id: edit.id }} className="flex flex-wrap items-end gap-2"><label className="text-sm font-mono text-white/70">Code<input name="p.code" required maxLength={30} autoComplete="off" className={INPUT} /></label>
          {sent && <Tell />}<button data-bm="ghost" className={BTN_QUIET}>Put it on this proposal</button></Do>}
      <p className="text-xs font-mono text-white/65">One code for each proposal. The client can type one too, before they accept. <Link href="/staff/discount-codes" className="underline">See every code</Link></p></Card>}
    {e.proposals.filter((p) => ["expired", "withdrawn"].includes(p.status)).length > 0 && <Card title="Earlier proposals">
      <Table head={["Version", "Status", "Total", "Sent", ""]} rows={e.proposals.filter((p) => ["expired", "withdrawn"].includes(p.status)).map((p) => [`v${p.version}`, p.status, money(p.total_cents, p.currency), when(p.sent_at),
        !live && may ? <Do key="r" name="proposal_reopen" back={back} params={{ id: p.id }}><button data-bm="ghost" className={BTN_QUIET}>Reopen as a new draft</button></Do> : null])} /></Card>}
    {!e.proposals.length && !draft && <Empty>Nothing sent yet for this enquiry.</Empty>}
  </>)
}
