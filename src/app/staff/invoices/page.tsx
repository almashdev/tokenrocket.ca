import { Collect } from "@/features/portal/Collect"
import Link from "next/link"
import { CopyText } from "@/features/portal/copy"
import { countries, HELP, KNOWN, LINES, type Desk, type DirectOne } from "@/features/portal/direct-invoice"
import { canFix, kindWords, voidWords } from "@/features/portal/payment-fix"
import type { Q } from "@/features/portal/types"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, Table, TellSwitch, when } from "@/features/portal/ui"
import { countryName } from "@/features/visitors/countries"
import { chainName, txUrl } from "@/lib/crypto/chains"
import { shortDate, torontoToday } from "@/lib/dates"
import { env } from "@/lib/env"
import { longDate, money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Invoices" }
const L = "text-sm font-sans text-white/70"
const Line = ({ n }: { n: number }) => <div className="grid gap-2 grid-cols-[1fr_8rem]"><label className={L}>Line {n}<input name={`p.line_${n}`} required={n === 1} maxLength={160} className={INPUT} /></label><label className={L}>Amount<input name={`p.amount_${n}`} required={n === 1} inputMode="decimal" className={INPUT} /></label></div>
const state = (i: { status: string; overdue: boolean; chase_count: number }) => <><Badge tone={i.status === "paid" ? "ok" : i.status === "void" ? "muted" : i.overdue ? "hot" : "warm"}>{i.status === "open" && i.overdue ? "overdue" : i.status}</Badge>{i.chase_count > 0 && i.status === "open" ? ` ${i.chase_count} reminder(s)` : ""}</>

// Finance and Admin: an invoice to any person or company, without a project (0163). ?on=<id> opens one: what is paid, a credit, a void.
export default async function Invoices({ searchParams }: { searchParams: Q }) {
  const q = await searchParams
  const d = await door<Desk>("staff_read", "invoices", { limit: 200, ...(q.on ? { on: q.on } : {}) })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Invoices</h1>
    <Notice q={q} />
    {d.one && <One i={d.one} />}
    <Card title="Invoices without a project">{d.rows.length ? <Table head={["Invoice", "To", "For", "Total", "Paid", "Status", "Due"]} ids={d.rows.map((i) => i.id)} rows={d.rows.map((i) => [<Link key="n" href={`/staff/invoices?on=${i.id}`} className="underline whitespace-nowrap">{i.number}</Link>, i.company ? `${i.client_name}, ${i.company}` : i.client_name, i.label,
      money(i.total_cents, i.currency), money(i.paid_cents, i.currency), <span key="s">{state(i)}</span>, i.due_on])} /> : <Empty>No invoice yet. Write the first one below.</Empty>}</Card>
    <Card title="Write an invoice"><p className="text-sm font-sans text-white/60">{HELP}</p>
      <Do name="invoice_direct" back="/staff/invoices" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={L}>Name of the person or company<input name="p.name" maxLength={120} className={INPUT} /></label>
          <label className={L}>Email<input name="p.email" type="email" required className={INPUT} /></label>
          <label className={L}>Company, if it is a person<input name="p.company" maxLength={160} className={INPUT} /></label>
          <label className={L}>Country<select name="p.country" className={INPUT}>{countries().map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select></label>
          <label className={L}>What it is for<input name="p.label" required maxLength={160} className={INPUT} /></label>
          <label className={L}>Currency<select name="p.currency" className={INPUT}><option value="usd" className="bg-gray-900">USD</option><option value="cad" className="bg-gray-900">CAD</option></select></label>
          <label className={L}>Due<input name="p.due_on" type="date" min={torontoToday()} aria-describedby="due-help" className={INPUT} /><span id="due-help" className="text-xs text-white/60">Empty: {d.due_days} days from today.</span></label>
          <label className={`${L} flex items-center gap-2 min-h-11`}><input type="checkbox" role="switch" className="switch" name="p.canadian" value="true" />Client in Canada: add HST ({d.tax_bp_ca / 100} percent)</label>
        </div>
        <fieldset className="space-y-2"><legend className={L}>Lines, before tax</legend>{[1, 2, 3].map((n) => <Line key={n} n={n} />)}
          <details><summary className={`${L} cursor-pointer min-h-11 flex items-center underline`}>More lines</summary><div className="space-y-2">{Array.from({ length: LINES - 3 }, (_, i) => <Line key={i} n={i + 4} />)}</div></details></fieldset>
        <p className="text-xs font-sans text-white/60">{KNOWN}</p>
        <div className="flex flex-wrap items-center gap-4"><TellSwitch /><button data-bm="primary" className={BTN}>Issue the invoice</button></div>
      </Do></Card>
  </>)
}

function One({ i }: { i: DirectOne }) {
  const back = `/staff/invoices?on=${i.id}`, m = (c: number) => money(c, i.currency), link = `${env.appUrl}/pay/${i.pay_token}`, due = i.total_cents - i.paid_cents
  return (<Card title={`${i.number}: ${i.label}`} action={i.status !== "void" && <a href={`/staff/invoices/${i.id}`} data-bm="ghost" className={BTN_QUIET}>PDF</a>}>
    <Facts rows={[["To", [i.client.name, i.client.company, i.client.email, i.client.country ? countryName(i.client.country) : null].filter(Boolean).join(", ")], ["Status", state(i)], ["Issued", `${when(i.issued_at)}${i.by ? `, ${i.by}` : ""}`], ["Due", longDate(i.due_on)],
      ...(i.void_reason ? [["Why it was voided", i.void_reason] as [string, string]] : []), ...(i.takes ? [["Pay link", <CopyText key="l" value={link} label="pay link"><a href={link} className="underline break-all">{link.slice(0, link.length - 52)}...</a></CopyText>] as [string, React.ReactNode]] : [])]} />
    <Table head={["Line", "Amount"]} rows={[...i.lines.map((l) => [l.label, m(l.cents)]), ...(i.tax_cents ? [[`HST (${i.tax_bp / 100} percent)`, m(i.tax_cents)]] : []), ["Total", m(i.total_cents)], ["Paid", m(i.paid_cents)], ["Still due", m(i.status === "void" ? 0 : due)]]} />
    {i.status === "open" && <div className="space-y-4" data-testid="invoice-acts">
      {due > 0 && <Collect i={i} stop={i.stop} back={back} end link={false} />}
      <Do name="invoice_record_payment" back={back} params={{ invoice_id: i.id }} className="flex flex-wrap gap-2 items-end"><label className={L}>Amount received<input name="p.amount" required inputMode="decimal" className={`${INPUT} w-36`} /></label>
        <label className={L}>Coin<select name="p.asset_code" className={`${INPUT} w-44`}>{i.assets.map((a) => <option key={a.code} value={a.code} className="bg-gray-900">{a.symbol} on {chainName(a.chain)}</option>)}</select></label>
        <label className={L}>Transaction hash<input name="p.tx_hash" required className={`${INPUT} w-48`} /></label><label className={L}>Coin amount<input name="p.units" inputMode="decimal" className={`${INPUT} w-28`} /></label><button data-bm="ghost" className={BTN_QUIET}>Record by hand</button></Do>
      <Do name="invoice_credit" back={back} params={{ id: i.id }} className="flex flex-wrap gap-2 items-end"><label className={L}>Take off, before tax<input name="p.amount" required inputMode="decimal" className={`${INPUT} w-36`} /></label><label className={`${L} flex-1 min-w-48`}>Why, the client reads it<input name="p.reason" required minLength={3} className={INPUT} /></label><TellSwitch /><button data-bm="ghost" className={BTN_QUIET}>Credit it</button></Do>
      {i.paid_cents === 0 && <Do name="invoice_void" back={back} params={{ id: i.id }} className="flex flex-wrap gap-2 items-end"><label className={`${L} flex-1 min-w-48`}>Why it is voided<input name="p.reason" required minLength={3} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Void it</button></Do>}
    </div>}
    {i.payments.length > 0 && <Table head={["When", "Kind", "Credited", "Coin", "Transaction", "Refunded", "Refund (to the client's address)"]} ids={i.payments.map((y) => y.id)} rows={i.payments.map((y) => { const u = txUrl(y.chain, y.tx_hash)
      return [when(y.created_at), <span key="k">{kindWords(y)}{y.kind === "void" && <span className="block text-white/60">{voidWords(y.mark)}</span>}</span>, y.kind === "void" ? <s key="c" className="text-white/60">{m(y.amount_cents)}</s> : m(y.amount_cents), `${y.coin_amount ?? y.asset_code} (${chainName(y.chain)})`,
        u ? <a key="t" href={u} target="_blank" rel="noopener noreferrer" className="underline">{y.tx_hash.slice(0, 12)}...</a> : y.tx_hash.slice(0, 12), y.refunded_cents ? m(y.refunded_cents) : "",
        y.kind === "refund" || y.kind === "void" || y.refunded_cents >= y.amount_cents ? null : <div key="r" className="space-y-2"><Do name="refund_ask" back={back} params={{ payment_id: y.id, asset_code: y.asset_code }} className="flex flex-wrap gap-2 min-w-72">
          <input name="p.amount" aria-label="Refund amount" placeholder={`Amount (${i.currency.toUpperCase()})`} inputMode="decimal" className={`${INPUT} w-28`} /><input name="p.to_address" aria-label={`The client's ${chainName(y.chain)} address`} placeholder={`Client's ${chainName(y.chain)} address`} className={`${INPUT} w-48`} />
          <input name="p.reason" aria-label="Why the refund" placeholder="Why" className={`${INPUT} w-32`} /><button data-bm="ghost" className={BTN_QUIET}>Ask for refund</button></Do>{canFix(y) && <Link href={`/staff/payments?on=${y.id}`} className="text-sm underline">On the wrong invoice? Correct it</Link>}</div>] })} />}
    <Table head={["Update to the client", "When", "Email", ""]} ids={i.notices.map((n) => n.id)} rows={i.notices.map((n) => [n.code.replace(/_/g, " "), shortDate(n.at.slice(0, 10)), n.quiet ? "not emailed" : "emailed",
      n.can_email ? <Do key="e" name="notice_email" back={back} params={{ id: n.id }}><button data-bm="ghost" className={BTN_QUIET}>Email it now</button></Do> : null])} />
  </Card>)
}
