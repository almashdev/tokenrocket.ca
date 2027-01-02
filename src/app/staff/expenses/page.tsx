import Link from "next/link"
import { factsOf, FILTERS, FROM, INTRO, paidBy, payers, RECEIPT_TYPES, repeatFrom, stateOf, type Expense, type ExpenseDesk } from "@/features/portal/expenses"
import type { Q } from "@/features/portal/types"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, Table, Tabs, Tile, TILE_PAIRS } from "@/features/portal/ui"
import { torontoToday } from "@/lib/dates"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Expenses" }
const L = "text-sm font-sans text-white/70"
const Pick = ({ name, options, label, first }: { name: string; options: Array<[string, string]>; label: string; first?: string }) => <label className={L}>{label}<select name={name} className={INPUT}>{first !== undefined && <option value="" className="bg-gray-900">{first}</option>}{options.map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select></label>
/** The fields an expense and a repeated cost share; `p` is the prefix of an action form. */
const Fields = ({ d, p = "" }: { d: ExpenseDesk; p?: string }) => <>
  <label className={L}>Who was paid<input name={`${p}supplier`} required maxLength={120} className={INPUT} /></label>
  <label className={L}>What for<input name={`${p}what`} required maxLength={200} className={INPUT} /></label>
  <Pick name={`${p}account`} label="Kind of cost" options={d.kinds.map((k) => [k.code, k.name])} />
  <Pick name={`${p}project`} label="Project" first="No project" options={d.projects.map((x) => [x.number, `${x.number} ${x.name}`])} />
  <div className="grid grid-cols-[1fr_1fr_6rem] gap-2"><label className={L}>Amount<input name={`${p}amount`} required inputMode="decimal" className={INPUT} /></label><label className={L}>HST in it<input name={`${p}tax`} inputMode="decimal" placeholder="0" className={INPUT} /></label><Pick name={`${p}currency`} label="Currency" options={[["cad", "CAD"], ["usd", "USD"]]} /></div>
</>
const File = ({ need }: { need: boolean }) => <label className={L}>Receipt: PDF, JPG or PNG, up to 10 MB{need ? "" : " (you can add it later)"}<input type="file" name="file" accept={RECEIPT_TYPES} required={need} className={`${INPUT} py-2`} /></label>

// Every role: what you paid yourself, with its receipt, and where it stands. Finance and Admin: every expense, a yes or no, what is owed to
// the team, and the costs that repeat each month (0161). Money is sent outside this site; here it is only recorded.
export default async function Expenses({ searchParams }: { searchParams: Q }) {
  const q = await searchParams
  const d = await door<ExpenseDesk>("staff_read", "expenses", { limit: 200, ...(q.status ? { status: q.status } : {}), ...(q.on ? { on: q.on } : {}) })
  const one = q.on ? d.rows.find((e) => e.id === q.on) : undefined
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Expenses</h1>
    <Notice q={q} />
    <p className="text-sm font-sans text-white/70">{INTRO(d.all)}</p>
    <div className={TILE_PAIRS}>
      <Tile label="Waiting for a yes" value={d.waiting} late={d.all} href="/staff/expenses?status=waiting" />
      {Object.entries(d.month).map(([cur, c]) => <Tile key={cur} label={`Spent this month, ${cur.toUpperCase()}`} value={money(c, cur)} />)}
      {d.owed.map((o) => <Tile key={o.name + o.currency} label={d.all ? `Owed to ${o.name}, ${o.count} ${o.count === 1 ? "expense" : "expenses"}` : "Owed to you"} value={money(o.cents, o.currency)} href="/staff/expenses?status=owed" />)}
    </div>
    {one && <One e={one} d={d} />}
    <Card title={d.all ? "Every expense" : "Your expenses"}><Tabs label="Which expenses" items={FILTERS.map(([v, l]) => ({ label: l, href: v ? `/staff/expenses?status=${v}` : "/staff/expenses", on: (q.status ?? "") === v }))} />
      {d.rows.length ? <Table head={["Paid on", "To", "For", "Kind", "Amount", ...(d.all ? ["Paid by"] : []), "Project", "Status", "Receipt", ""]} ids={d.rows.map((e) => e.id)} rows={d.rows.map((e) => [e.spent_on, e.supplier, e.what, e.kind, e.status === "void" || e.status === "declined" ? <s key="a" className="text-white/60">{money(e.amount_cents, e.currency)}</s> : money(e.amount_cents, e.currency), ...(d.all ? [paidBy(e)] : []),
        e.project_id ? <Link key="p" href={`/staff/projects/${e.project_id}`} className="underline whitespace-nowrap">{e.project}</Link> : "", <Badge key="s" tone={stateOf(e).tone}>{stateOf(e).text}</Badge>, e.receipt ? <a key="r" href={`/staff/expenses/receipt?id=${e.id}`} target="_blank" rel="noopener" className="underline">Open</a> : "",
        <Link key="o" href={`/staff/expenses?on=${e.id}`} data-bm="ghost" className={BTN_QUIET}>{e.can_decide ? "Check it" : e.can_pay_back ? "Pay back" : "Details"}</Link>])} /> : <Empty>{q.status ? "Nothing here." : "No expense yet. Add the first one below."}</Empty>}</Card>
    <Card title="Add an expense"><form method="post" action="/api/staff/expenses" encType="multipart/form-data" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><Fields d={d} /><label className={L}>Paid on<input type="date" name="spent_on" required defaultValue={torontoToday()} max={torontoToday()} className={INPUT} /></label>
        {d.all && <Pick name="payer" label="Paid by" options={payers(d)} />}<File need={!d.all} /></div>
      <button data-bm="primary" className={BTN}>Add the expense</button></form></Card>
    {d.all && <Card title="Costs that repeat each month"><p className={L}>Each one is proposed on its day and waits for your yes, with one To do a month. Was the bill different? Change the amount when you say yes.</p>
      {d.repeats.length ? <Table head={["To", "For", "Kind", "Amount", "Day", "Project", ""]} ids={d.repeats.map((r) => r.id)} rows={d.repeats.map((r) => [r.supplier, r.what, r.kind, money(r.amount_cents, r.currency), `${r.day}, ${repeatFrom(r.paid_from)}`, r.project ?? "",
        <Do key="s" name="expense_recurring_stop" back="/staff/expenses" params={{ id: r.id }}><button data-bm="ghost" className={BTN_QUIET}>Stop it</button></Do>])} /> : <Empty>Nothing repeats yet.</Empty>}
      <details><summary className={`${L} cursor-pointer min-h-11 flex items-center underline`}>Add a repeated cost</summary><Do name="expense_recurring_add" back="/staff/expenses" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2"><Fields d={d} p="p." /><label className={L}>Day of the month, 1 to 28<input name="p.day" required inputMode="numeric" className={INPUT} /></label><Pick name="p.from" label="Paid from" options={FROM} /></div>
        <button data-bm="ghost" className={BTN_QUIET}>Save the repeated cost</button></Do></details></Card>}
  </>)
}

function One({ e, d }: { e: Expense; d: ExpenseDesk }) {
  const back = `/staff/expenses?on=${e.id}`, st = stateOf(e)
  return (<Card title={`${e.supplier}, ${money(e.amount_cents, e.currency)}`} action={e.receipt && <a href={`/staff/expenses/receipt?id=${e.id}`} target="_blank" rel="noopener" data-bm="ghost" className={BTN_QUIET}>Open the receipt</a>}>
    <Facts rows={[["Status", <Badge key="s" tone={st.tone}>{st.text}</Badge>], ...factsOf(e)]} />
    <div className="space-y-4" data-testid="expense-acts">
      {!e.receipt && e.can_void && <form method="post" action="/api/staff/expenses" encType="multipart/form-data" className="flex flex-wrap gap-2 items-end"><input type="hidden" name="id" value={e.id} /><File need /><button data-bm="ghost" className={BTN_QUIET}>Add the receipt</button></form>}
      {e.can_decide && <><Do name="expense_decide" back={back} params={{ id: e.id, approve: "true" }} className="flex flex-wrap gap-2 items-end">
          <label className={L}>Kind of cost<select name="p.account" defaultValue={e.account} className={INPUT}>{d.kinds.map((k) => <option key={k.code} value={k.code} className="bg-gray-900">{k.name}</option>)}</select></label>
          <label className={L}>Project<select name="p.project" defaultValue={e.project ?? ""} className={INPUT}><option value="" className="bg-gray-900">No project</option>{d.projects.map((x) => <option key={x.number} value={x.number} className="bg-gray-900">{x.number} {x.name}</option>)}</select></label>
          {e.repeated && <label className={L}>Amount of the bill<input name="p.amount" inputMode="decimal" defaultValue={(e.amount_cents / 100).toFixed(2)} className={`${INPUT} w-32`} /></label>}
          <label className={L}>HST in it<input name="p.tax" inputMode="decimal" defaultValue={(e.tax_cents / 100).toFixed(2)} className={`${INPUT} w-28`} /></label><button data-bm="primary" className={BTN}>Approve</button></Do>
        <Do name="expense_decide" back={back} params={{ id: e.id, approve: "false" }} className="flex flex-wrap gap-2 items-end"><label className={`${L} flex-1 min-w-48`}>Why not{e.payer ? ", the person reads it" : ""}<input name="p.reason" required minLength={3} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Decline</button></Do></>}
      {d.all && e.status === "waiting" && !e.can_decide && <p className={L}>You paid this yourself, so somebody else in Finance or an Admin checks it.</p>}
      {e.can_pay_back && <Do name="expense_paid_back" back={back} params={{ id: e.id }} className="flex flex-wrap gap-2 items-end"><label className={L}>Paid back on<input type="date" name="p.paid_on" required defaultValue={torontoToday()} min={e.spent_on} max={torontoToday()} className={INPUT} /></label><Pick name="p.from" label="From" options={FROM} />
        <label className={`${L} flex-1 min-w-40`}>Note<input name="p.note" maxLength={200} className={INPUT} /></label><button data-bm="primary" className={BTN}>Mark paid back</button></Do>}
      {e.can_void && !(e.can_decide && e.payer) && <Do name="expense_void" back={back} params={{ id: e.id }} className="flex flex-wrap gap-2 items-end"><label className={`${L} flex-1 min-w-48`}>{e.status === "waiting" ? "Why you take it back" : "Why it is voided"}<input name="p.reason" required minLength={3} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>{e.status === "waiting" ? "Take it back" : "Void it"}</button></Do>}
    </div>
  </Card>)
}
