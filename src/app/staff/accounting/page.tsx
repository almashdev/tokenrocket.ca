import Link from "next/link"
import { redirect, unstable_rethrow } from "next/navigation"
import { Card, Do, Empty, INPUT, BTN, BTN_QUIET, Notice, Table } from "@/features/portal/ui"
import { isoDay } from "@almash/kit/time"
import { VIEWS, isDay, isView, ledgerTables } from "@almash/kit/ledger"
import { door, requireStaff } from "@/server/staff-session"
import { DbError } from "@/lib/db/repo"

export const metadata = { title: "Accounting" }

// Accounting (the in-house ledger): every payment and refund is posted as a balanced entry within a minute, once. Finance
// and Admin read the trial balance, profit and loss, balance sheet, general ledger, GST/HST return and what is owed, write
// manual entries, close months and download any view as CSV or PDF. Amounts are CAD; dates are Toronto dates.
export const dynamic = "force-dynamic"
type R = Record<string, unknown>
const P = "/staff/accounting"
export default async function Accounting({ searchParams }: { searchParams: Promise<{ error?: string; done?: string; view?: string; from?: string; to?: string; account?: string }> }) {
  if (!["admin", "finance"].includes((await requireStaff()).role)) redirect("/staff")
  const sp = await searchParams
  const view = isView(sp.view ?? "") ? sp.view! : "tb"
  const q = { view, ...(isDay(sp.from ?? "") ? { from: sp.from } : {}), ...(isDay(sp.to ?? "") ? { to: sp.to } : {}), ...(sp.account && /^\d{4}$/.test(sp.account) ? { account: sp.account } : {}) }
  let d: R | null = null, error = ""
  try { d = await door<R>("staff_read", "accounting", q) } catch (e) { unstable_rethrow(e); error = e instanceof DbError ? e.message : "The books could not be read." }
  const qs = (k: string, more: Record<string, string> = {}) => new URLSearchParams({ view: k, from: String(d?.from ?? ""), to: String(d?.to ?? ""), ...more }).toString()
  const accounts = Array.isArray(d?.accounts) ? (d.accounts as Array<{ code: string; name: string }>) : []
  const periods = Array.isArray(d?.periods) ? (d.periods as Array<{ month: string; closed_at: string; by: string | null }>) : []
  const tables = d ? ledgerTables(d, false, { party: "Client", payee: "Client" }) : []
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Accounting</h1>
    <p className="text-sm font-mono text-white/60">Every payment and refund is posted within a minute. Amounts are in {String(d?.currency ?? "CAD")}; a USD payment is booked at the rate in Settings, Accounting. Dates are Toronto dates.</p>
    <Notice q={sp} />
    {Number(d?.waiting ?? 0) > 0 && <p role="status" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 text-sm font-mono text-amber-100">{String(d?.waiting)} {Number(d?.waiting) === 1 ? "payment or refund is" : "payments and refunds are"} not in the books yet. {d?.no_rate ? "The USD to CAD rate is missing: an Admin sets it in Settings, Accounting." : "They enter within a minute. If this line stays, look in Tasks."}</p>}
    <nav className="flex flex-wrap gap-2" aria-label="Accounting views">{Object.entries(VIEWS).map(([k, label]) => <Link key={k} href={`${P}?${qs(k)}`} aria-current={k === view ? "page" : undefined} className={k === view ? BTN : BTN_QUIET}>{label}</Link>)}</nav>
    <form className="flex flex-wrap items-end gap-3" method="get" action={P}>
      <input type="hidden" name="view" value={view} />
      {view === "tb" || view === "bs" ? null : <label className="text-sm font-mono text-white/70">From<input className={`${INPUT} mt-1`} type="date" name="from" defaultValue={String(d?.from ?? "")} /></label>}
      <label className="text-sm font-mono text-white/70">{view === "tb" || view === "bs" ? "As of" : "To"}<input className={`${INPUT} mt-1`} type="date" name="to" defaultValue={String(d?.to ?? "")} /></label>
      {view === "gl" ? <label className="text-sm font-mono text-white/70">Account (blank: all)<input className={`${INPUT} mt-1`} name="account" inputMode="numeric" maxLength={4} defaultValue={sp.account ?? ""} placeholder="2100" /></label> : null}
      <button data-bm="primary" className={BTN} type="submit">Show</button>
      {d ? <><a data-bm="ghost" className={BTN_QUIET} href={`${P}/export?${qs(view, { format: "csv", ...(sp.account ? { account: sp.account } : {}) })}`}>Download CSV</a>
        <a data-bm="ghost" className={BTN_QUIET} href={`${P}/export?${qs(view, { format: "pdf", ...(sp.account ? { account: sp.account } : {}) })}`}>Download PDF</a></> : null}
    </form>
    {error ? <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{error}</p> : null}
    {d && view === "journal" && Number(d.problems) > 0 ? <p role="alert" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-mono text-amber-200">{Number(d.problems)} money events could not be posted. They are on the to do list.</p> : null}
    {tables.map((x) => <Card key={x.title} title={x.title}>{x.rows.length ? <Table list={{ tools: false }} head={x.head.map((h) => h || " ")} rows={x.rows} /> : <Empty>Nothing in this period.</Empty>}</Card>)}
    {d && view === "journal" ? <>
      <Card title="Write a manual entry">
        <p className="text-sm font-mono text-white/60">For what the site does not post: wallet or bank fees, GST/HST on bills (account 1300), a CRA payment, an opening balance. Debits equal credits. To correct an entry, reverse it.</p>
        <Do name="ledger_entry" back={`${P}?view=journal`} className="grid gap-2">
          <div className="flex flex-wrap gap-2"><input className={`${INPUT} w-40`} type="date" name="p.posted_on" aria-label="Date" /><input className={`${INPUT} w-64`} name="p.memo" required minLength={2} maxLength={300} placeholder="What it is for" aria-label="What it is for" /><input className={`${INPUT} w-36`} name="p.ref" maxLength={80} placeholder="Reference" aria-label="Reference (optional)" /></div>
          {[1, 2, 3, 4].map((i) => <div className="flex flex-wrap gap-2" key={i}><select className={`${INPUT} w-64`} name={`p.account_${i}`} defaultValue="" aria-label={`Account ${i}`}><option value="" className="bg-gray-900">None</option>{accounts.map((a) => <option key={a.code} value={a.code} className="bg-gray-900">{a.code} {a.name}</option>)}</select>
            <input className={`${INPUT} w-28`} name={`p.debit_${i}`} inputMode="decimal" placeholder="Debit" aria-label={`Debit ${i}`} /><input className={`${INPUT} w-28`} name={`p.credit_${i}`} inputMode="decimal" placeholder="Credit" aria-label={`Credit ${i}`} /></div>)}
          <div><button data-bm="primary" className={BTN}>Post the entry</button></div>
        </Do>
      </Card>
      <Card title="Reverse a manual entry"><Do name="ledger_entry" back={`${P}?view=journal`} params={{ action: "reverse" }} className="flex flex-wrap gap-2"><input className={`${INPUT} w-40`} name="p.id" inputMode="numeric" required placeholder="Entry number" aria-label="Entry number" /><button data-bm="ghost" className={BTN_QUIET}>Reverse it</button></Do></Card>
      <Card title="Close a month">
        <p className="text-sm font-mono text-white/60">A closed month takes no manual entries; anything the site posts for it lands on the first open day after. Finance closes a month once the wallet and bank records match; only an Admin reopens one.</p>
        <Do name="ledger_period" back={`${P}?view=journal`} className="flex flex-wrap gap-2"><input className={`${INPUT} w-44`} type="date" name="p.month" required aria-label="Any day in the month" /><button data-bm="primary" className={BTN}>Close the month</button></Do>
        {periods.length ? <Table list={{ tools: false }} head={["Month", "Closed", "By"]} rows={periods.map((p) => [String(p.month).slice(0, 7), isoDay(p.closed_at), p.by ?? ""])} /> : <Empty>No month is closed yet.</Empty>}
        {periods.length ? <Do name="ledger_period" back={`${P}?view=journal`} params={{ action: "reopen" }} className="flex flex-wrap gap-2"><select className={`${INPUT} w-44`} name="p.month" aria-label="Month to reopen">{periods.map((p) => <option key={p.month} value={p.month} className="bg-gray-900">{String(p.month).slice(0, 7)}</option>)}</select><button data-bm="ghost" className={BTN_QUIET}>Reopen (Admin)</button></Do> : null}
      </Card>
    </> : null}
  </>)
}
