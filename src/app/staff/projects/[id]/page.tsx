import { canFix, kindWords, type Mark } from "@/features/portal/payment-fix"
import { Linked } from "@almash/kit/links"
import { cache } from "react"
import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, Table, TellSwitch, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { chainName, txUrl } from "@/lib/crypto/chains"
import { door, doorRecord, requireStaff } from "@/server/staff-session"
import { changePrice, signedLine, SOW_DOCS } from "@/features/proposal/words"
import { SignedElsewhere } from "@/features/proposal/SignedElsewhere"
import { PayLink } from "@/features/portal/PayLink"
import { torontoToday } from "@/lib/dates"
import { ProjectDataChecks } from "@/features/portal/DataChecks"
import { LeadEmailBox } from "@almash/kit/ui/lead-email-box"
import { emailClient } from "@/server/actions/staff"
import { fileFacts, filesNote, type FilesNote, type ProjectFile } from "@/features/projects/files"
import { joinUrl, SUGGEST } from "@/features/clients/join"
import { fixLine, fixWhy, type FixLine } from "@/features/projects/step-fix"
import { History } from "@/features/inbox/Inbox"

interface Pj {
  id: string; number: string; status: string; project_name: string; currency: string; created_at: string; client_name: string; sales_name: string | null; delivery_name: string | null; delivery_id: string | null
  total_cents: number; paid_cents: number; open_cents: number; overdue: boolean; signed_at: string | null; signed_outside: { on: string; why: string; by: string | null } | null; proposal_id: string; may_collect: boolean; stops: Record<string, { kind: string; why: string; at: string; by: string | null }>; starts_on: string | null; delivered_at: string | null; cancel_reason: string | null; lead_id: string | null; enquiry_id: string
  client: { name: string; company: string | null; country: string | null; email: string | null; phone: string | null; email_ok: boolean; activated: boolean; last_sign_in_at: string | null; second_name: string | null; second_email: string | null }
  proposal: { summary: string | null; deposit_pct: number; lines: Array<{ name: string; qty: number; amount_cents: number }> }
  milestones: Array<{ id: string; title: string; due_on: string | null; status: string; needs_approval: boolean; note: string | null; client_note: string | null }>
  invoices: Array<{ id: string; number: string; kind: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; chase_count: number }>
  payments: Array<{ id: string; reference: string; kind: string; amount_cents: number; refunded_cents: number; currency: string; asset_code: string; chain: string; coin_amount: string | null; tx_hash: string; created_at: string; note: string | null; recorded_by: string | null; mark?: Mark | null }>
  quotes: Array<{ id: string; invoice: string; symbol: string; chain: string; amount: string; received: string; status: string; late: boolean; created_at: string; expires_at: string }>
  assets: Array<{ code: string; symbol: string; chain: string }>
  refunds: Array<{ id: string; amount_cents: number; reason: string; status: string; asked_by: string; decided_by: string | null; created_at: string; asset_code: string; to_address: string; tx_hash: string | null }>
  changes: Array<{ id: string; body: string; status: string; amount_cents: number | null; weeks: number | null; asked_by: string; created_at: string }>
  messages: Array<{ id: string; author: string; staff_name: string | null; body: string; at: string }>
  documents: Array<{ id: string; kind: string; created_at: string; sha256: string }>
  files: ProjectFile[] | null; files_note: FilesNote
  history: Array<{ from: string | null; to: string; at: string; reason: string | null; by: string }>
  notices: Array<{ id: string; code: string; at: string; audience: string; quiet: boolean; can_email: boolean }>; later_cents: number; back_cents: number; credit_refs: Record<string, number>; can_start: boolean
  twin: { id: string | null; email: string } | null; may_email: boolean; fixes: FixLine[]; staff: Array<{ id: string; name: string; role: string }>; refund_limit_cents: number; cancel_refund_pct: number; data_checks: unknown; client_id: string
}
const read = cache((id: string) => doorRecord<Pj>("project", "id", id))
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await read((await params).id).catch(() => null)
  return { title: p ? `${p.number} ${p.project_name}` : "Project" }
}
/** On unless switched off: then the client gets no email about this change (the project shows it, and it can be emailed later). */
const MONEY_ROLES = ["admin", "finance"]

// One project for staff: status and history, milestones, invoices and payments, refunds, changes, messages, documents
// and every notice sent. What a role may do is decided by app.door; the buttons only mirror it.
function ChangeMilestone({ ms, back }: { ms: Pj["milestones"][number]; back: string }) {
  const label = "block text-sm font-mono text-white/70"
  if (ms.status === "review") return <Do name="milestone_change" back={back} params={{ id: ms.id, do: "take_back" }}><button data-bm="ghost" className={BTN_QUIET}>Take it back</button></Do>
  return <details><summary className="cursor-pointer text-sm font-mono text-white/80 underline">Change or remove</summary><div className="mt-3 space-y-4 min-w-64">
    <Do name="milestone_change" back={back} params={{ id: ms.id, do: "save" }} className="space-y-2">
      <label className={label}>Milestone<input name="p.title" defaultValue={ms.title} required className={INPUT} /></label>
      <label className={label}>New date<input type="date" name="p.due_on" defaultValue={ms.due_on ?? ""} required={!!ms.due_on} className={INPUT} /></label>
      <label className={`${label} flex items-center gap-2`}><input type="checkbox" role="switch" className="switch" name="p.needs_approval" value="true" defaultChecked={ms.needs_approval} />Client approves it</label>
      <label className={label}>Why the date moves (the client reads it)<input name="p.why" maxLength={500} className={INPUT} /></label>
      <button data-bm="ghost" className={BTN_QUIET}>Save</button></Do>
    <Do name="milestone_change" back={back} params={{ id: ms.id, do: "remove" }} className="space-y-2 border-t border-white/10 pt-3">
      <label className={label}>Why it is taken out (the client reads it)<input name="p.why" required minLength={3} maxLength={500} className={INPUT} /></label>
      <button data-bm="ghost" className={BTN_QUIET}>Remove it</button></Do></div></details>
}
/** An open invoice for who collects it: the link to pay it, one reminder a day, and a stop when the client will not pay or disputes it. */
function Collect({ i, stop, back, end }: { i: Pj["invoices"][number]; stop?: Pj["stops"][string]; back: string; end: boolean }) {
  if (stop) return <div className="space-y-2 rounded-md border border-amber-400/40 bg-amber-400/10 p-3"><p className="text-sm font-mono text-amber-100">{stop.kind === "refused" ? "The client says they will not pay." : "The client disputes this invoice."} No reminder goes out. {stop.by}, {when(stop.at)}: {stop.why}</p>
    {end && <Do name="invoice_stop" back={back} params={{ invoice_id: i.id, kind: "end" }} className="flex flex-wrap gap-2"><input name="p.why" required minLength={3} maxLength={300} aria-label={`What changed on ${i.number}`} placeholder="What changed" className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Allow reminders again</button></Do>}</div>
  return <><div className="flex flex-wrap gap-2"><PayLink invoice={i.id} number={i.number} /><Do name="invoice_remind" back={back} params={{ invoice_id: i.id }}><button data-bm="ghost" className={BTN_QUIET}>Send a payment reminder</button></Do></div>
    <details><summary className="cursor-pointer min-h-11 content-center text-sm font-mono text-white/80 underline">They will not pay, or dispute it</summary>
      <Do name="invoice_stop" back={back} params={{ invoice_id: i.id }} className="space-y-2">
        <select name="p.kind" required defaultValue="" aria-label={`What happened with ${i.number}`} className={INPUT}><option value="" className="bg-gray-900">What happened?</option><option value="refused" className="bg-gray-900">They refuse to pay</option><option value="disputed" className="bg-gray-900">They dispute the invoice</option></select>
        <input name="p.why" required minLength={3} maxLength={300} aria-label={`What the client said about ${i.number}`} placeholder="What they said" className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Stop the reminders and tell Finance</button></Do></details></>
}
export default async function StaffProject({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const [{ id }, q, me] = await Promise.all([params, searchParams, requireStaff()])
  const p = await read(id)
  const back = `/staff/projects/${id}`
  // who works with this client reads what they wrote everywhere: the database decides
  const inbox = me.role !== "finance" && await door("staff_read", "inbox", { what: "history", person: p.client_id, only: "work" }).then(() => true, () => false)
  const money_ = MONEY_ROLES.includes(me.role), delivery = ["admin", "delivery"].includes(me.role), closed = ["closed", "cancelled"].includes(p.status)
  const openMs = p.milestones.some((x) => x.status !== "done"), openInv = p.invoices.some((x) => x.status === "open")
  const m = (c: number | null) => money(c ?? 0, p.currency)
  return (<>
    <p className="text-sm font-mono text-white/65"><Link href="/staff/projects" className="underline">Projects</Link> / <CopyText value={p.number} label="project number" /></p>
    <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">{p.number} {p.project_name}</h1><Badge tone={p.status === "live" ? "ok" : "warm"}>{p.status.replace("_", " ")}</Badge>{p.overdue && <Badge tone="hot">overdue</Badge>}</div>
    <Notice q={q} />
    <ProjectDataChecks issues={p.data_checks} projectId={p.id} clientId={p.client_id} who={`${p.number}, ${p.client.name}`} />
    <div className="grid gap-6 lg:grid-cols-2">
      {/* density-allow: one project on one page, and each part shows only at its own stage */}
      <Card title="Client">
        <Facts rows={[["Name", p.client.name], ["Company", p.client.company], ["Email", p.client.email ? <CopyText key="e" value={p.client.email} label="email" /> : null], ["Phone", p.client.phone], ["Country", p.client.country], ["Second contact", [p.client.second_name, p.client.second_email].filter(Boolean).join(", ")],
          ["Account", p.client.activated ? (p.client.last_sign_in_at ? `Open, last sign-in ${when(p.client.last_sign_in_at)}` : "Open") : "Not opened yet"], ["Lead", p.lead_id ? <Link key="l" href={`/staff/leads/${p.lead_id}`} className="underline">Open the lead</Link> : "With a colleague"]]} />
        {p.twin && <p className="text-sm font-mono text-amber-100">{SUGGEST} {p.twin.id ? <Link href={joinUrl(p.client_id, p.twin.id)} className="underline">See if they can be joined</Link> : <>It is {p.twin.email}. If it is the same person, ask an Admin to join them.</>}</p>}
      </Card>
      <Card title="Where it stands">
        <Facts rows={[["Total", m(p.total_cents)], ["Paid", m(p.paid_cents)], ["Due now", m(p.open_cents)], ["Invoiced on delivery", p.later_cents > 0 ? m(p.later_cents) : null], ["To send back", p.back_cents > 0 ? m(p.back_cents) : null], ["Signed", p.signed_outside ? signedLine(p.signed_outside) : when(p.signed_at)], ["Started", p.starts_on ?? ""], ["Sales", p.sales_name], ["Delivery lead", p.delivery_name ?? "Not assigned"]]} />
        {me.role === "admin" && !closed && !p.signed_at && <SignedElsewhere proposalId={p.proposal_id} back={back} today={torontoToday()} />}
        {me.role === "admin" && !closed && <Do name="project_assign" back={back} params={{ id }} className="flex flex-wrap gap-2 items-end">
          <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Delivery lead<select name="p.staff_id" defaultValue={p.delivery_id ?? ""} className={INPUT}>{p.staff.map((s) => <option key={s.id} value={s.id} className="bg-gray-900">{s.name} ({s.role})</option>)}</select></label>
          <button data-bm="ghost" className={BTN_QUIET}>Assign</button></Do>}
        {!closed && <div className="flex flex-wrap gap-2">
          {delivery && p.can_start && <Do name="project_status" back={back} params={{ id, status: "live" }}><button data-bm="primary" className={BTN} data-guide="project-start">Start the work</button></Do>}
          {delivery && p.status === "live" && openMs && <p className="text-sm font-mono text-white/70">Finish or remove the open milestones, then mark the project delivered here.</p>}
          {delivery && p.status === "live" && !openMs && <Do name="project_status" back={back} params={{ id, status: "delivered" }}><button data-bm="primary" className={BTN} data-guide="project-deliver">Mark delivered (issues the balance invoice)</button></Do>}
          {money_ && p.status === "delivered" && openInv && <p className="text-sm font-mono text-white/70">An invoice is still open. Once it is paid or voided you can close the project here.</p>}
          {money_ && p.status === "delivered" && !openInv && <Do name="project_status" back={back} params={{ id, status: "closed" }}><button data-bm="primary" className={BTN}>Close the project</button></Do>}
          {(p.status === "delivered" || p.status === "closed") && me.role !== "finance" && <Do name="review_ask" back={back} params={{ project_id: id }}><button data-bm="ghost" className={BTN_QUIET}>Ask for a review</button></Do>}
        </div>}
        {me.role === "admin" && !closed && p.status !== "delivered" && <Do name="project_status" back={back} params={{ id, status: "cancelled" }} className="flex flex-wrap gap-2 items-end">
          <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Why it is cancelled (the client sees it)<input name="p.reason" className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Cancel the project</button>
          <p className="text-xs font-mono text-white/65 w-full">Open invoices are voided. Before work starts the statement of work refunds {p.cancel_refund_pct} percent of the deposit: ask for it on the payment below.</p></Do>}
        {(p.status === "closed" ? money_ : delivery && (["live", "delivered"].includes(p.status) || (me.role === "admin" && p.status === "signed"))) && <Link href={`${back}/fix`} className="inline-flex items-center min-h-11 text-sm font-mono underline text-white/80">Undo this step or change its day</Link>}
        {p.cancel_reason && <p className="text-sm font-mono text-white/70">Cancelled: {p.cancel_reason}</p>}
      </Card>
    </div>

    <Card title="Results reports" action={<Link href={`/staff/projects/${id}/reports`} className="underline text-sm font-mono text-white/80">Open reports</Link>}>
      <p className="text-sm font-mono text-white/70">One a week while the work is live: figures with their sources, what happened, what is next. The delivery lead or an Admin publishes it to the client.{["delivered", "closed"].includes(p.status) && me.role !== "finance" && <> The work is delivered: <Link href="/staff/case-studies" className="underline">write a case study</Link> from its figures.</>}</p>
    </Card>

    <Card title="Milestones">
      {p.milestones.length ? <Table head={["Milestone", "Date", "Status", "Notes", "", ""]} rows={p.milestones.map((ms) => [ms.title, ms.due_on ?? "", <Badge key="s" tone={ms.status === "done" ? "ok" : ms.status === "review" ? "warm" : "muted"}>{ms.status === "review" ? "with the client" : ms.status}</Badge>,
        [ms.note && <span key="u" className="block">We sent: <Linked>{ms.note}</Linked></span>, ms.client_note && <span key="c" className="block">Client: <Linked>{ms.client_note}</Linked></span>], delivery && ms.status === "open" && ["deposit_paid", "live"].includes(p.status) ? <Do key="d" name="milestone_deliver" back={back} params={{ id: ms.id }} className="flex gap-2"><input name="p.note" aria-label={`Note for ${ms.title}`} placeholder="Note and link" className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Deliver</button></Do> : null, delivery && !closed && <div key="c" className="space-y-2">{ms.status !== "done" && <ChangeMilestone ms={ms} back={back} />}{ms.status !== "open" && ["deposit_paid", "live"].includes(p.status) && <Link href={`${back}/fix?step=${ms.id}`} className="inline-flex items-center min-h-11 text-sm font-mono underline text-white/80">{ms.status === "done" ? "Undo or change the day" : "Put it right"}</Link>}</div>])} />
        : <Empty>No milestones yet.</Empty>}
      {delivery && !closed && <Do name="milestone_save" back={back} params={{ project_id: id }} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto_auto] items-end">
        <label className="text-sm font-mono text-white/70">New milestone<input name="p.title" className={INPUT} /></label><label className="text-sm font-mono text-white/70">Date<input type="date" name="p.due_on" className={INPUT} /></label>
        <label className="text-sm font-mono text-white/70 flex items-center gap-2"><input type="checkbox" role="switch" className="switch" name="p.needs_approval" value="true" />Client approves it</label><button data-bm="ghost" className={BTN_QUIET}>Add</button></Do>}
    </Card>

    <Card title="Invoices and payments">
      {p.back_cents > 0 && <p role="status" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 text-sm font-mono text-amber-100" data-testid="credit-back">The price went down after the client paid: {m(p.back_cents)} goes back to them. Finance asks for their address, then for the refund beside the payment: pick The lower price.</p>}
      <Table head={["Invoice", "For", "Total", "Paid", "Status", "Due", ""]} rows={p.invoices.map((i) => [<a key="n" id={i.number} href={`/staff/invoices/${i.id}`} className="underline whitespace-nowrap scroll-mt-20">{i.number}</a>, i.label, m(i.total_cents), m(i.paid_cents),
        <Badge key="s" tone={i.status === "paid" ? "ok" : "warm"}>{i.status}{i.chase_count ? `, ${i.chase_count} reminder(s)` : ""}</Badge>, i.due_on,
        (money_ || p.may_collect) && i.status === "open" ? <div key="a" className="space-y-2 min-w-64">
          {p.may_collect && (i.kind !== "deposit" || p.signed_at) && <Collect i={i} stop={p.stops[i.id]} back={back} end={money_} />}{money_ && <>
          <Do name="invoice_record_payment" back={back} params={{ invoice_id: i.id }} className="flex flex-wrap gap-2"><input name="p.amount" aria-label={`Amount credited on ${i.number}`} placeholder={`Credit (${p.currency.toUpperCase()})`} inputMode="decimal" className={`${INPUT} w-28`} />
            <select name="p.asset_code" aria-label="Coin it was paid in" className={`${INPUT} w-40`}>{p.assets.map((a) => <option key={a.code} value={a.code} className="bg-gray-900">{a.symbol} on {chainName(a.chain)}</option>)}</select>
            <input name="p.tx_hash" aria-label="Transaction hash" placeholder="Transaction hash" className={`${INPUT} w-40`} /><input name="p.units" aria-label="Coin amount" placeholder="Coin amount" inputMode="decimal" className={`${INPUT} w-28`} /><button data-bm="ghost" className={BTN_QUIET}>Record by hand</button></Do>
          {i.paid_cents === 0 && <Do name="invoice_void" back={back} params={{ id: i.id }} className="flex gap-2"><input name="p.reason" aria-label={`Why ${i.number} is voided`} placeholder="Why void it" className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Void</button></Do>}</>}
        </div> : null])} />
      {money_ && !closed && <Do name="invoice_other" back={back} params={{ project_id: id }} className="flex flex-wrap gap-2 items-end">
        <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Another invoice: what for<input name="p.label" className={INPUT} /></label><label className="text-sm font-mono text-white/70">Amount before tax<input name="p.amount" inputMode="decimal" className={INPUT} /></label><TellSwitch /><button data-bm="ghost" className={BTN_QUIET}>Issue invoice</button></Do>}
      {p.payments.length > 0 && <Table head={["When", "Invoice", "Kind", "Credited", "Coin", "Transaction", "Refunded", money_ ? "Refund (to the client's address)" : ""]} rows={p.payments.map((y) => {
        const u = txUrl(y.chain, y.tx_hash)
        return [when(y.created_at), y.reference, kindWords(y),
          y.kind === "void" ? <s key="v" className="text-white/60 whitespace-nowrap">{m(y.amount_cents)}</s> : m(y.amount_cents), `${y.coin_amount ?? y.asset_code} (${chainName(y.chain)})`, u ? <a key="t" href={u} target="_blank" rel="noopener noreferrer" className="underline">{y.tx_hash.slice(0, 12)}...</a> : y.tx_hash.slice(0, 12), y.refunded_cents ? m(y.refunded_cents) : "",
          !money_ ? null : y.kind === "void" ? <Link key="v" href={`/staff/payments?on=${y.id}`} className="underline">Why it was voided</Link> : y.kind !== "refund" && y.refunded_cents < y.amount_cents ? <div key="r" className="space-y-2"><Do name="refund_ask" back={back} params={{ payment_id: y.id, asset_code: y.asset_code }} className="flex flex-wrap gap-2 min-w-72">
            <input name="p.amount" aria-label="Refund amount" placeholder={`Amount (${p.currency.toUpperCase()})`} inputMode="decimal" className={`${INPUT} w-28`} />
            <input name="p.to_address" aria-label={`The client's ${chainName(y.chain)} address`} placeholder={`Client's ${chainName(y.chain)} address`} className={`${INPUT} w-48`} />
            {p.credit_refs[y.reference] ? <select name="p.credit" required defaultValue="" aria-label="What the refund is for" className={`${INPUT} w-64`}><option value="" className="bg-gray-900">What is it for?</option>
              <option value="true" className="bg-gray-900">The lower price, up to {m(p.credit_refs[y.reference]!)}</option><option value="false" className="bg-gray-900">Something else</option></select> : null}
            <input name="p.reason" aria-label="Why the refund" placeholder="Why" className={`${INPUT} w-32`} /><button data-bm="ghost" className={BTN_QUIET}>Ask for refund</button></Do>{canFix(y) && <Link href={`/staff/payments?on=${y.id}`} className="text-sm underline">On the wrong invoice? Correct it</Link>}</div> : null]
      })} />}
      {p.quotes.length > 0 && <Table head={["Quoted", "Invoice", "Asked", "Received", "Status", "Held until"]} rows={p.quotes.map((x) => [when(x.created_at), x.invoice, `${x.amount} ${x.symbol} on ${chainName(x.chain)}`, `${x.received} ${x.symbol}`,
        <Badge key="s" tone={x.status === "paid" ? "ok" : ["underpaid", "overpaid", "seen"].includes(x.status) ? "hot" : "muted"}>{x.status}{x.late ? ", late" : ""}</Badge>, when(x.expires_at)])} />}
      {money_ && <p className="text-xs font-mono text-white/65">Refunds up to {m(p.refund_limit_cents)} are approved at once; above it an Admin who did not ask approves them. Then send the coin from our wallet and record the hash in Approvals. Nothing here sends funds.</p>}
      {p.refunds.length > 0 && <Table head={["Asked", "Amount", "To", "Reason", "By", "Status", "Decided by"]} rows={p.refunds.map((a) => [when(a.created_at), m(a.amount_cents), <span key="t" className="break-all">{a.to_address}</span>, a.reason, a.asked_by,
        a.status === "done" ? "sent" : a.status === "approved" ? "approved, to send" : a.status, a.decided_by ?? ""])} />}
    </Card>

    <Card title="Changes to the scope">
      {p.changes.length ? p.changes.map((s) => <div key={s.id} className="rounded-lg border border-white/10 p-3 space-y-2 text-sm font-mono">
        <p className="text-white whitespace-pre-line"><Linked>{s.body}</Linked></p><p className="text-white/60">{s.asked_by === "client" ? "Asked by the client" : "Proposed by us"}, {when(s.created_at)}: {s.status}{s.amount_cents !== null ? `, ${changePrice(s.amount_cents, p.currency)}` : ""}</p>
        {["asked", "quoted", "expired"].includes(s.status) && !closed && me.role !== "finance" && <Do name="change_quote" back={back} params={{ id: s.id }} className="flex flex-wrap gap-2 items-end">
          <label className="text-white/70">Price before tax (a minus lowers the price)<input name="p.amount" inputMode="text" defaultValue={s.amount_cents !== null ? String(s.amount_cents / 100) : ""} className={`${INPUT} w-32`} /></label>
          <label className="text-white/70">Extra weeks<input name="p.weeks" inputMode="numeric" defaultValue={s.weeks ? String(s.weeks) : ""} className={`${INPUT} w-24`} /></label>
          <label className="text-white/70 flex-1 min-w-48">Note to the client<input name="p.answer" className={INPUT} /></label><TellSwitch /><button data-bm="ghost" className={BTN_QUIET}>{s.status === "asked" ? "Send the price" : "Price again"}</button></Do>}
      </div>) : <Empty>No changes asked.</Empty>}
      {!closed && me.role !== "finance" && <Do name="change_quote" back={back} params={{ project_id: id }} className="flex flex-wrap gap-2 items-end">
        <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Propose a change<input name="p.body" className={INPUT} /></label><label className="text-sm font-mono text-white/70">Price before tax (a minus lowers the price)<input name="p.amount" inputMode="text" className={`${INPUT} w-32`} /></label><TellSwitch /><button data-bm="ghost" className={BTN_QUIET}>Send to the client</button></Do>}
    </Card>

    <Card title="Messages with the client" action={inbox ? <Link href={`/staff/inbox?c=text:${id}`} className="inline-flex items-center min-h-11 text-sm font-mono underline text-white/80">Open in the inbox</Link> : undefined}>
      {!p.client.email_ok && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 p-3 text-sm font-mono text-red-200">Email to this client does not arrive. They see your message only when they open their account. Ask them for another address.</p>}
      <Do name="project_message" back={back} params={{ project_id: id }} className="space-y-2"><label className="block text-sm font-mono text-white/70">Write to the client {p.client.email_ok ? "(emailed to them, signed with your first name)" : "(in their account only)"}<textarea name="p.body" rows={3} className={`${INPUT} py-2`} /></label><button data-bm="primary" className={BTN}>Send</button></Do>
      {p.messages.map((x) => <div key={x.id} className={`rounded-lg p-3 text-sm font-mono ${x.author === "client" ? "bg-white/5" : "bg-red-600/10 border border-red-600/20"}`}><p className="text-white/65 text-xs">{x.author === "client" ? p.client.name : x.staff_name}, {when(x.at)}</p><p className="text-white whitespace-pre-line"><Linked>{x.body}</Linked></p></div>)}
    </Card>

    {p.files && <div id="files" className="scroll-mt-20"><Card title="Files from the client">
      {p.files.length ? <ul className="divide-y divide-white/10 text-sm font-mono" data-testid="client-files">{p.files.map((f) => <li key={f.id} id={`file-${f.id}`} className="flex flex-wrap items-center gap-x-3 pb-2 sm:pb-0 scroll-mt-20 target:bg-white/10"><a href={`/staff/files/${f.id}`} className="inline-flex min-h-11 items-center underline break-all">{f.name}</a> <span className="text-white/65">{fileFacts(f)}, {when(f.created_at)}</span></li>)}</ul>
        : <Empty>No files. The client adds them on their project page.</Empty>}
      {p.files.length > 0 && <p className="text-xs font-mono text-white/65">Only the client, the seller, the delivery lead and the Admins open these.</p>}
      {filesNote(p.files_note, when) && <p className="text-sm font-mono text-white/70">{filesNote(p.files_note, when)}</p>}</Card></div>}

    {p.may_email && p.client.email && <Card title="Email the client"><p className="text-sm font-mono text-white/70">For a longer text or one that is not about this project. It is in the client&apos;s conversation in the inbox, and you get a To do when they answer.</p><LeadEmailBox to={p.client.email} send={emailClient.bind(null, p.client_id)} /></Card>}

    {inbox && <Card title={`Everything with ${p.client.name}`}><details><summary className="cursor-pointer min-h-11 content-center text-sm font-mono text-white/80 underline">Show emails, chats, forms and messages</summary><History person={p.client_id} /></details></Card>}

    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Documents">{p.documents.length ? <ul className="space-y-1 text-sm font-mono">{p.documents.map((d) => <li key={d.id}><a href={`/staff/documents/${d.id}`} className="underline">{SOW_DOCS[d.kind] ?? d.kind}</a> {when(d.created_at)} <span className="text-white/65">sha256 {d.sha256.slice(0, 12)}</span></li>)}</ul> : <Empty>The certified copy appears once the client signs.</Empty>}</Card>
      <Card title="History">{p.history.length ? <Table head={["When", "Move", "By", "Why"]} rows={p.history.map((h) => [when(h.at), `${h.from ? `${h.from.replace("_", " ")} to ` : ""}${h.to.replace("_", " ")}`, h.by, h.reason ?? ""])} /> : <Empty>No moves yet.</Empty>}
        {p.fixes.length > 0 && <><h3 className="pt-3 font-sans font-semibold text-white">Put right by hand</h3><ul className="space-y-2 text-sm font-mono text-white/80" data-testid="step-fixes">{p.fixes.map((f) => <li key={f.at}>{fixLine(f)}<span className="block text-white/65">{when(f.at)}, {f.by}. {fixWhy(f)}</span></li>)}</ul></>}</Card>
    </div>
    <Card title="What the client was sent">{p.notices.length ? <Table head={["When", "Notice", "To", ""]} rows={p.notices.map((n) => [when(n.at), `${n.code.replace(/_/g, " ")}${n.quiet ? " (not emailed)" : ""}`, n.audience,
      n.can_email ? <Do key="e" name="notice_email" back={back} params={{ id: n.id }}><button data-bm="ghost" className={BTN_QUIET}>Email it now</button></Do> : null])} /> : <Empty>Nothing sent yet.</Empty>}</Card>
  </>)
}
