import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { refundAct } from "@/server/actions/projects"
import { door, requireStaff } from "@/server/staff-session"

interface Pj {
  id: string; number: string; status: string; project_name: string; currency: string; created_at: string; client_name: string; sales_name: string | null; delivery_name: string | null; delivery_id: string | null
  total_cents: number; paid_cents: number; open_cents: number; overdue: boolean; signed_at: string | null; starts_on: string | null; delivered_at: string | null; cancel_reason: string | null; lead_id: string; enquiry_id: string
  client: { name: string; company: string | null; country: string | null; email: string | null; phone: string | null; activated: boolean; last_sign_in_at: string | null; second_name: string | null; second_email: string | null }
  proposal: { summary: string | null; deposit_pct: number; lines: Array<{ name: string; qty: number; amount_cents: number }> }
  milestones: Array<{ id: string; title: string; due_on: string | null; status: string; needs_approval: boolean; note: string | null; client_note: string | null }>
  invoices: Array<{ id: string; number: string; kind: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; chase_count: number }>
  payments: Array<{ id: string; reference: string; kind: string; method: string; status: string; amount_cents: number; captured_cents: number; refunded_cents: number; currency: string; card_last4: string | null; created_at: string; disputed: boolean; error: string | null; recorded_by: string | null }>
  refunds: Array<{ id: string; amount_cents: number; reason: string; status: string; asked_by: string; decided_by: string | null; created_at: string; error: string | null }>
  changes: Array<{ id: string; body: string; status: string; amount_cents: number | null; weeks: number | null; asked_by: string; created_at: string }>
  messages: Array<{ id: string; author: string; staff_name: string | null; body: string; at: string }>
  documents: Array<{ id: string; kind: string; created_at: string; sha256: string }>
  history: Array<{ from: string | null; to: string; at: string; reason: string | null; by: string }>
  notices: Array<{ code: string; at: string; audience: string; text_state: string }>
  staff: Array<{ id: string; name: string; role: string }>; refund_limit_cents: number; cancel_refund_pct: number
}
const MONEY_ROLES = ["admin", "finance"]

// One project for staff: status and history, milestones, invoices and payments, refunds, changes, messages, documents
// and every notice sent. What a role may do is decided by app.door; the buttons only mirror it.
export default async function StaffProject({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const [{ id }, q, me] = await Promise.all([params, searchParams, requireStaff()])
  const p = await door<Pj>("staff_read", "project", { id })
  const back = `/staff/projects/${id}`
  const money_ = MONEY_ROLES.includes(me.role), delivery = ["admin", "delivery"].includes(me.role), closed = ["closed", "cancelled"].includes(p.status)
  const m = (c: number | null) => money(c ?? 0, p.currency)
  return (<>
    <p className="text-sm font-mono text-white/50"><Link href="/staff/projects" className="underline">Projects</Link> / {p.number}</p>
    <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">{p.number} {p.project_name}</h1><Badge tone={p.status === "live" ? "ok" : "warm"}>{p.status.replace("_", " ")}</Badge>{p.overdue && <Badge tone="hot">overdue</Badge>}</div>
    <Notice q={q} />
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Client">
        <Table head={["", ""]} rows={[["Name", p.client.name], ["Company", p.client.company], ["Email", p.client.email], ["Phone", p.client.phone], ["Country", p.client.country], ["Second contact", [p.client.second_name, p.client.second_email].filter(Boolean).join(", ")],
          ["Account", p.client.activated ? `Open, last sign-in ${when(p.client.last_sign_in_at)}` : "Not opened yet"], ["Lead", <Link key="l" href={`/staff/leads/${p.lead_id}`} className="underline">Open the lead</Link>]]} />
      </Card>
      <Card title="Where it stands">
        <Table head={["", ""]} rows={[["Total", m(p.total_cents)], ["Paid", m(p.paid_cents)], ["Due now", m(p.open_cents)], ["Signed", when(p.signed_at)], ["Started", p.starts_on ?? ""], ["Sales", p.sales_name], ["Delivery lead", p.delivery_name ?? "Not assigned"]]} />
        {me.role === "admin" && !closed && <Do name="project_assign" back={back} params={{ id }} className="flex flex-wrap gap-2 items-end">
          <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Delivery lead<select name="p.staff_id" defaultValue={p.delivery_id ?? ""} className={INPUT}>{p.staff.map((s) => <option key={s.id} value={s.id} className="bg-gray-900">{s.name} ({s.role})</option>)}</select></label>
          <button className={BTN_QUIET}>Assign</button></Do>}
        {!closed && <div className="flex flex-wrap gap-2">
          {delivery && p.status === "deposit_paid" && <Do name="project_status" back={back} params={{ id, status: "live" }}><button className={BTN}>Start the work</button></Do>}
          {delivery && p.status === "live" && <Do name="project_status" back={back} params={{ id, status: "delivered" }}><button className={BTN}>Mark delivered (issues the balance invoice)</button></Do>}
          {delivery && p.status === "delivered" && <Do name="project_status" back={back} params={{ id, status: "live" }}><button className={BTN_QUIET}>Back to live</button></Do>}
          {money_ && p.status === "delivered" && <Do name="project_status" back={back} params={{ id, status: "closed" }}><button className={BTN}>Close the project</button></Do>}
        </div>}
        {me.role === "admin" && !closed && p.status !== "delivered" && <Do name="project_status" back={back} params={{ id, status: "cancelled" }} className="flex flex-wrap gap-2 items-end">
          <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Why it is cancelled (the client sees it)<input name="p.reason" className={INPUT} /></label><button className={BTN_QUIET}>Cancel the project</button>
          <p className="text-xs font-mono text-white/50 w-full">Open invoices are voided. Before work starts the statement of work refunds {p.cancel_refund_pct} percent of the deposit: ask for it under Payments.</p></Do>}
        {p.cancel_reason && <p className="text-sm font-mono text-white/70">Cancelled: {p.cancel_reason}</p>}
      </Card>
    </div>

    <Card title="Milestones">
      {p.milestones.length ? <Table head={["Milestone", "Date", "Status", "Client", ""]} rows={p.milestones.map((ms) => [ms.title, ms.due_on ?? "", <Badge key="s" tone={ms.status === "done" ? "ok" : ms.status === "review" ? "warm" : "muted"}>{ms.status === "review" ? "with the client" : ms.status}</Badge>,
        ms.client_note ?? "", delivery && ms.status === "open" && ["deposit_paid", "live"].includes(p.status) ? <Do key="d" name="milestone_deliver" back={back} params={{ id: ms.id }} className="flex gap-2"><input name="p.note" aria-label={`Note for ${ms.title}`} placeholder="Note to the client" className={INPUT} /><button className={BTN_QUIET}>Deliver</button></Do> : null])} />
        : <Empty>No milestones yet.</Empty>}
      {delivery && !closed && <Do name="milestone_save" back={back} params={{ project_id: id }} className="grid gap-2 sm:grid-cols-[2fr_1fr_auto_auto] items-end">
        <label className="text-sm font-mono text-white/70">New milestone<input name="p.title" className={INPUT} /></label><label className="text-sm font-mono text-white/70">Date<input type="date" name="p.due_on" className={INPUT} /></label>
        <label className="text-sm font-mono text-white/70 flex items-center gap-2"><input type="checkbox" name="p.needs_approval" value="true" className="h-4 w-4" />Client approves it</label><button className={BTN_QUIET}>Add</button></Do>}
    </Card>

    <Card title="Invoices and payments">
      <Table head={["Invoice", "For", "Total", "Paid", "Status", "Due", ""]} rows={p.invoices.map((i) => [<a key="n" href={`/staff/invoices/${i.id}`} className="underline">{i.number}</a>, i.label, m(i.total_cents), m(i.paid_cents),
        <Badge key="s" tone={i.status === "paid" ? "ok" : "warm"}>{i.status}{i.chase_count ? `, ${i.chase_count} reminder(s)` : ""}</Badge>, i.due_on,
        money_ && i.status === "open" ? <div key="a" className="space-y-2 min-w-64">
          <Do name="invoice_record_payment" back={back} params={{ invoice_id: i.id }} className="flex flex-wrap gap-2"><input name="p.amount" aria-label={`Amount received on ${i.number}`} placeholder="Amount received" inputMode="decimal" className={`${INPUT} w-32`} />
            <select name="p.method" aria-label="How it was paid" className={`${INPUT} w-36`}><option value="bank" className="bg-gray-900">Wire</option><option value="etransfer" className="bg-gray-900">e-Transfer</option><option value="cheque" className="bg-gray-900">Cheque</option><option value="other" className="bg-gray-900">Other</option></select>
            <input name="p.note" aria-label="Payment note" placeholder="Reference" className={`${INPUT} w-32`} /><button className={BTN_QUIET}>Record</button></Do>
          {i.paid_cents === 0 && <Do name="invoice_void" back={back} params={{ id: i.id }} className="flex gap-2"><input name="p.reason" aria-label={`Why ${i.number} is voided`} placeholder="Why void it" className={INPUT} /><button className={BTN_QUIET}>Void</button></Do>}
        </div> : null])} />
      {money_ && !closed && <Do name="invoice_other" back={back} params={{ project_id: id }} className="flex flex-wrap gap-2 items-end">
        <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Another invoice: what for<input name="p.label" className={INPUT} /></label><label className="text-sm font-mono text-white/70">Amount before tax<input name="p.amount" inputMode="decimal" className={INPUT} /></label><button className={BTN_QUIET}>Issue invoice</button></Do>}
      {p.payments.length > 0 && <Table head={["When", "Invoice", "Kind", "Amount", "Refunded", "Status", "Card", money_ ? "Refund" : ""]} rows={p.payments.map((y) => [when(y.created_at), y.reference, y.kind === "manual" ? `${y.method}, recorded by ${y.recorded_by ?? ""}` : y.kind,
        m(y.kind === "charge" ? y.captured_cents || y.amount_cents : y.amount_cents), m(y.refunded_cents), <span key="s">{y.status}{y.disputed ? " (disputed)" : ""}{y.error ? `: ${y.error}` : ""}</span>, y.card_last4 ?? "",
        money_ && y.status === "succeeded" && y.kind !== "refund" ? <form key="r" action={refundAct} className="flex flex-wrap gap-2"><input type="hidden" name="payment_id" value={y.id} /><input type="hidden" name="back" value={back} />
          <input name="amount" aria-label="Refund amount" placeholder="Amount" inputMode="decimal" className={`${INPUT} w-28`} /><input name="reason" aria-label="Why the refund" placeholder="Why" className={`${INPUT} w-36`} /><button className={BTN_QUIET}>Refund</button></form> : null])} />}
      {money_ && <p className="text-xs font-mono text-white/50">Refunds up to {m(p.refund_limit_cents)} go at once; above it an Admin who did not ask approves them in Approvals.</p>}
      {p.refunds.length > 0 && <Table head={["Asked", "Amount", "Reason", "By", "Status", "Decided by"]} rows={p.refunds.map((a) => [when(a.created_at), m(a.amount_cents), a.reason, a.asked_by, a.error ? `${a.status}: ${a.error}` : a.status, a.decided_by ?? ""])} />}
    </Card>

    <Card title="Changes to the scope">
      {p.changes.length ? p.changes.map((s) => <div key={s.id} className="rounded-lg border border-white/10 p-3 space-y-2 text-sm font-mono">
        <p className="text-white whitespace-pre-line">{s.body}</p><p className="text-white/60">{s.asked_by === "client" ? "Asked by the client" : "Proposed by us"}, {when(s.created_at)}: {s.status}{s.amount_cents !== null ? `, ${m(s.amount_cents)} before tax` : ""}</p>
        {["asked", "quoted"].includes(s.status) && me.role !== "finance" && <Do name="change_quote" back={back} params={{ id: s.id }} className="flex flex-wrap gap-2 items-end">
          <label className="text-white/70">Price before tax<input name="p.amount" inputMode="decimal" defaultValue={s.amount_cents !== null ? String(s.amount_cents / 100) : ""} className={`${INPUT} w-32`} /></label>
          <label className="text-white/70">Extra weeks<input name="p.weeks" inputMode="numeric" defaultValue={s.weeks ? String(s.weeks) : ""} className={`${INPUT} w-24`} /></label>
          <label className="text-white/70 flex-1 min-w-48">Note to the client<input name="p.answer" className={INPUT} /></label><button className={BTN_QUIET}>{s.status === "quoted" ? "Price again" : "Send the price"}</button></Do>}
      </div>) : <Empty>No changes asked.</Empty>}
      {!closed && me.role !== "finance" && <Do name="change_quote" back={back} params={{ project_id: id }} className="flex flex-wrap gap-2 items-end">
        <label className="text-sm font-mono text-white/70 flex-1 min-w-48">Propose a change<input name="p.body" className={INPUT} /></label><label className="text-sm font-mono text-white/70">Price before tax<input name="p.amount" inputMode="decimal" className={`${INPUT} w-32`} /></label><button className={BTN_QUIET}>Send to the client</button></Do>}
    </Card>

    <Card title="Messages with the client">
      <Do name="project_message" back={back} params={{ project_id: id }} className="space-y-2"><label className="block text-sm font-mono text-white/70">Write to the client (emailed to them, signed with your first name)<textarea name="p.body" rows={3} className={`${INPUT} py-2`} /></label><button className={BTN}>Send</button></Do>
      {p.messages.map((x) => <div key={x.id} className={`rounded-lg p-3 text-sm font-mono ${x.author === "client" ? "bg-white/5" : "bg-red-600/10 border border-red-600/20"}`}><p className="text-white/50 text-xs">{x.author === "client" ? p.client.name : x.staff_name}, {when(x.at)}</p><p className="text-white whitespace-pre-line">{x.body}</p></div>)}
    </Card>

    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Documents">{p.documents.length ? <ul className="space-y-1 text-sm font-mono">{p.documents.map((d) => <li key={d.id}><a href={`/staff/documents/${d.id}`} className="underline">{d.kind === "signed_sow" ? "Signed statement of work" : d.kind}</a> {when(d.created_at)} <span className="text-white/40">sha256 {d.sha256.slice(0, 12)}</span></li>)}</ul> : <Empty>The certified copy appears once the client signs.</Empty>}</Card>
      <Card title="History">{p.history.length ? <Table head={["When", "Move", "By", "Why"]} rows={p.history.map((h) => [when(h.at), `${h.from ? `${h.from.replace("_", " ")} to ` : ""}${h.to.replace("_", " ")}`, h.by, h.reason ?? ""])} /> : <Empty>No moves yet.</Empty>}</Card>
    </div>
    <Card title="What the client was sent">{p.notices.length ? <Table head={["When", "Notice", "To", "Text"]} rows={p.notices.map((n) => [when(n.at), n.code.replace(/_/g, " "), n.audience, n.text_state === "none" ? "" : n.text_state])} /> : <Empty>Nothing sent yet.</Empty>}</Card>
  </>)
}
