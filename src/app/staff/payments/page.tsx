import { shortDate } from "@/lib/dates"
import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, Tile, TILE_PAIRS, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import { EXTRA_ADMIN, EXTRA_HELP, type Extra } from "@/features/portal/extra-money"
import { canFix, FIX_HELP, fixTargets, kindWords, voidWords, type Mark } from "@/features/portal/payment-fix"
import type { Q } from "@/features/portal/types"
import { chainName, txUrl } from "@/lib/crypto/chains"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Payments" }

interface Pay { rows: Array<{ id: string; created_at: string; reference: string; kind: string; amount_cents: number; refunded_cents: number; currency: string; asset_code: string; chain: string; coin_amount: string | null; tx_hash: string; project_id: string | null; url: string | null; client_name: string | null; note: string | null; recorded_by: string | null; mark?: Mark | null }>
  open: Array<{ id: string; number: string; label: string; url: string; client_name: string; total_cents: number; paid_cents: number; currency: string; due_on: string; overdue: boolean; chase_count: number; takes?: boolean }>
  unmatched: Array<{ id: string; chain: string; asset_code: string; amount: string; tx_hash: string; to_address: string; from_address: string | null; status: string; at: string }>
  watching: Array<{ id: string; invoice: string; url: string; client_name: string; asset_code: string; amount: string; received: string; status: string; late: boolean; address: string; expires_at: string }>
  extras: Extra[]
  wallets: Array<{ chain: string; label: string | null; address: string | null; xpub: boolean }>
  totals: Record<string, number> | null }
const tx = (chain: string, hash: string) => { const u = txUrl(chain, hash); return <CopyText value={hash} label="transaction">{u ? <a href={u} target="_blank" rel="noopener noreferrer" className="underline whitespace-nowrap">{hash.slice(0, 12)}...</a> : hash.slice(0, 12)}</CopyText> }

// Finance and Admin: every crypto payment and refund, the open invoices, transfers that matched no invoice (link or
// ignore them), the quotes being watched and the receiving wallets in use (an Admin changes them under Wallets).
export default async function Payments({ searchParams }: { searchParams: Q }) {
  const q = await searchParams
  const p = await door<Pay>("staff_read", "payments", { limit: 200, ...(q.on ? { on: q.on } : {}) })
  const one = q.on ? p.rows.find((y) => y.id === q.on) : undefined
  return (<>
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">Payments</h1><a href="/staff/payments/export" data-bm="ghost" className={BTN_QUIET}>Download payments (CSV)</a></div>
    <Notice q={q} />
    <div className={TILE_PAIRS}>
      {Object.entries(p.totals ?? {}).map(([cur, cents]) => <Tile key={cur} label={`Received this month, ${cur.toUpperCase()}`} value={money(cents, cur)} />)}
      <Tile label="Invoices open" value={p.open.length} /><Tile label="Overdue" value={p.open.filter((i) => i.overdue).length} late /><Tile label="Transfers to match" value={p.unmatched.length} />
    </div>
    {one && one.kind !== "refund" && <One y={one} open={p.open} />}
    {p.unmatched.length > 0 && <Card title="Transfers that matched no invoice"><p className="text-sm font-mono text-white/60">A transfer to our wallet with an amount no quote asked for. Find the client (the amount, the time, the sender), then link it to their invoice with what it is worth, or ignore it if it is not ours.</p>
      <Table head={["When", "Amount", "Transaction", "From", "Status", "Link it", "Or ignore"]} ids={p.unmatched.map((t) => t.id)} rows={p.unmatched.map((t) => [when(t.at), `${t.amount} (${chainName(t.chain)})`, tx(t.chain, t.tx_hash), t.from_address ? <span key="f" className="break-all">{t.from_address}</span> : "", t.status,
        <Do key="l" name="crypto_transfer_link" back="/staff/payments" params={{ transfer_id: t.id }} className="flex flex-wrap gap-2">
          <select name="p.invoice_id" aria-label="Invoice" className={`${INPUT} w-44`}>{p.open.map((i) => <option key={i.id} value={i.id} className="bg-gray-900">{i.number} {i.client_name}</option>)}</select>
          <input name="p.amount" aria-label="Worth, in the invoice currency" placeholder="Worth" inputMode="decimal" className={`${INPUT} w-24`} /><button data-bm="ghost" className={BTN_QUIET} disabled={t.status !== "confirmed"} title={t.status !== "confirmed" ? 'Wait until the transfer is confirmed.' : undefined}>Link</button></Do>,
        <Do key="i" name="crypto_transfer_ignore" back="/staff/payments" params={{ transfer_id: t.id }} className="flex gap-2"><input name="p.note" aria-label="Why it is not ours" placeholder="Why" className={`${INPUT} w-28`} /><button data-bm="ghost" className={BTN_QUIET}>Ignore</button></Do>])} /></Card>}
    {p.extras.length > 0 && <Card title="Extra money to settle"><p className="text-sm font-mono text-white/60">{EXTRA_HELP}</p>
      <Table head={["Invoice", "Client", "Extra", "Worth", "Credit it", "Or send it back"]} ids={p.extras.map((x) => x.id)} rows={p.extras.map((x) => [<Link key="n" href={x.url} className="underline">{x.invoice}</Link>, x.client_name, `${x.amount} (${chainName(x.chain)})`, money(x.cents, x.currency),
        x.invoices.length ? <Do key="c" name="crypto_extra_settle" back="/staff/payments" params={{ quote_id: x.id, how: "credited" }} className="flex flex-wrap gap-2">
          <select name="p.invoice_id" aria-label="Invoice to credit" className={`${INPUT} w-36`}>{x.invoices.map((i) => <option key={i.id} value={i.id} className="bg-gray-900">{i.number}</option>)}</select><button data-bm="ghost" className={BTN_QUIET}>Credit it</button></Do> : "No open invoice it fits on",
        !x.can_return ? EXTRA_ADMIN : <Do key="r" name="crypto_extra_settle" back="/staff/payments" params={{ quote_id: x.id, how: "returned" }} className="flex flex-wrap gap-2"><input name="p.to_address" required aria-label="The client's address" placeholder="Client's address" className={`${INPUT} w-40`} />
          <input name="p.tx_hash" required aria-label="Hash of your transfer" placeholder="Your transaction hash" className={`${INPUT} w-40`} /><button data-bm="ghost" className={BTN_QUIET}>Mark sent back</button></Do>])} /></Card>}
    <Card title="Being paid now">{p.watching.length ? <Table head={["Invoice", "Client", "Asked", "Received", "Status", "Held until"]} rows={p.watching.map((w) => [<Link key="n" href={w.url} className="underline">{w.invoice}</Link>, w.client_name, w.amount, w.received,
      <Badge key="s" tone={["underpaid", "overpaid"].includes(w.status) ? "hot" : w.status === "seen" ? "warm" : "muted"}>{w.status}{w.late ? ", late" : ""}</Badge>, when(w.expires_at)])} /> : <Empty>No payment on its way.</Empty>}</Card>
    <Card title="Open invoices">{p.open.length ? <Table head={["Invoice", "Client", "For", "Due", "Still due", "Reminders"]} rows={p.open.map((i) => [<Link key="n" href={i.url} className="underline">{i.number}</Link>, i.client_name, i.label,
      <span key="d">{shortDate(i.due_on)}{i.overdue && <> <Badge tone="hot">overdue</Badge></>}</span>, money(i.total_cents - i.paid_cents, i.currency), String(i.chase_count)])} /> : <Empty>Every invoice is paid.</Empty>}</Card>
    <Card title="Payments and refunds">{p.rows.length ? <Table head={["When", "Invoice", "Client", "Kind", "Credited", "Coin", "Transaction", "Refunded", ""]} ids={p.rows.map((y) => y.id)} rows={p.rows.map((y) => [when(y.created_at), y.url ? <Link key="r" href={y.url} className="underline">{y.reference}</Link> : y.reference,
      y.client_name ?? "", <span key="k">{kindWords(y)}{y.kind === "void" && <span className="block text-white/60">{voidWords(y.mark)}</span>}</span>, y.kind === "void" ? <s key="c" className="text-white/60 sm:whitespace-nowrap">{money(y.amount_cents, y.currency)}</s> : money(y.kind === "refund" ? -y.amount_cents : y.amount_cents, y.currency), `${y.coin_amount ?? y.asset_code} (${chainName(y.chain)})`, tx(y.chain, y.tx_hash),
      y.refunded_cents ? money(y.refunded_cents, y.currency) : "",
      y.mark?.tell ? <Tell key="t" id={y.mark.tell} on={y.id} /> : canFix(y) ? <Link key="f" href={`/staff/payments?on=${y.id}`} data-bm="ghost" className={BTN_QUIET}>Correct</Link> : null])} /> : <Empty>No payments yet.</Empty>}</Card>
    <Card title="Receiving wallets">{p.wallets.length ? <Table head={["Network", "Label", "Address"]} rows={p.wallets.map((w) => [chainName(w.chain), w.label ?? "", <span key="a" className="break-all">{w.xpub || !w.address ? "A new address for every invoice" : <CopyText value={w.address} label="address" />}</span>])} />
      : <Empty>No wallet yet: an Admin adds them under Wallets.</Empty>}</Card>
  </>)
}

const Tell = ({ id, on }: { id: string; on: string }) => <Do name="notice_email" back={`/staff/payments?on=${on}`} params={{ id }}><button data-bm="ghost" className={BTN_QUIET}>Email the client</button></Do>
/** One payment (?on=<id>): what was corrected on it, or the three ways to correct it. */
function One({ y, open }: { y: Pay["rows"][number]; open: Pay["open"] }) {
  const back = `/staff/payments?on=${y.id}`, to = fixTargets(open, y)
  const why = <label className="text-sm font-sans text-white/70 flex-1 min-w-40">Why<input name="p.reason" required minLength={3} className={INPUT} /></label>
  const pick = <label className="text-sm font-sans text-white/70 flex-1 min-w-52">To invoice<select name="p.invoice" className={INPUT}>{to.map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select></label>
  return (<Card title={`Payment of ${money(y.amount_cents, y.currency)} on ${y.reference}`}>
    <p className="text-sm font-sans text-white/80">{when(y.created_at)}, {y.client_name}: {kindWords(y)}.</p>
    {y.kind === "void" && <><p className="text-sm font-sans text-white/70">{voidWords(y.mark)}</p>{y.mark?.tell ? <Tell id={y.mark.tell} on={y.id} /> : <p className="text-sm font-sans text-white/60">The client was emailed about it.</p>}</>}
    {canFix(y) && <div className="space-y-4" data-testid="payment-fix"><p className="text-sm font-sans text-white/60">{FIX_HELP}</p>
      {to.length > 0 ? <Do name="payment_fix" back={back} params={{ payment_id: y.id, what: "move" }} className="flex flex-wrap gap-2 items-end">{pick}{why}<button data-bm="ghost" className={BTN_QUIET}>Move it</button></Do>
        : <p className="text-sm font-sans text-white/60">No other open invoice in {y.currency.toUpperCase()} to move it to. Issue the right invoice first.</p>}
      {to.length > 0 && y.kind === "manual" && <Do name="payment_fix" back={back} params={{ payment_id: y.id, what: "split" }} className="flex flex-wrap gap-2 items-end">{pick}<label className="text-sm font-sans text-white/70 w-40">Amount to move<input name="p.amount" required inputMode="decimal" className={INPUT} /></label>{why}<button data-bm="ghost" className={BTN_QUIET}>Split it</button></Do>}
      {y.kind === "manual" ? <Do name="payment_fix" back={back} params={{ payment_id: y.id, what: "void" }} className="flex flex-wrap gap-2 items-end">{why}<button data-bm="ghost" className={BTN_QUIET}>Void it</button></Do>
        : <p className="text-sm font-sans text-white/60">It was seen on the network, so it keeps its transaction: only its invoice can change.</p>}
    </div>}
  </Card>)
}
