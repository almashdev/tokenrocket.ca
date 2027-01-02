import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { InnerPage } from "@/features/site/inner-shell"
import { AutoRefresh, CoinPicker, Copy, PayHelp, QrPick, TestWallet, TimeLeft } from "@/features/pay/client"
import { qrSvg } from "@/features/pay/qr"
import { EXPIRED, FEES, LINK_OVER, MOVED, NOT_DUE, WAITING, checkLine, networkWarning, overLine, quoteLink, quoteStatus, rateLine, renew, underLine, type Extra, type PayQuote } from "@/features/pay/words"
import { chainName, txUrl } from "@/lib/crypto/chains"
import { env } from "@/lib/env"
import { rpc } from "@/lib/db/repo"
import { isLinkToken, linkTokenHash } from "@/lib/link-token"
import { isAppShell } from "@/lib/native/shell"
import { money } from "@/lib/money"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Pay an invoice | TokenRocket", robots: { index: false, follow: false } }
interface View { number: string; label: string; kind: string; project: string | null; project_name: string | null; project_id: string | null; lines: Array<{ label: string; cents: number }>; currency: string; subtotal_cents: number; tax_cents: number; total_cents: number
  paid_cents: number; due_cents: number; status: string; link_expired: boolean; offered: Array<{ code: string; chain: string; symbol: string }>; quote: PayQuote | null; proposal_token: string | null; moved: string | null; extras: Extra[] }

const box = "rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-4"
const RED = "inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold"
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto", timeZoneName: "short" })

// The crypto payment page for one invoice. The pay link is the key; it shows no contact details. The client picks a
// coin, sends the exact amount to the address shown, and the page follows the transfer to its confirmations.
export default async function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const [{ token }, h] = await Promise.all([params, headers()])
  if (!isLinkToken(token)) notFound()
  // the store app has no crypto feature (store listing): there the page sends the client to the browser
  const inApp = isAppShell(h.get("user-agent"))
  const v = await rpc<View | null>("crypto_pay_view", { p_token_sha256: await linkTokenHash(token) })
  if (!v) notFound()
  const q = v.quote ? { ...v.quote, status: quoteStatus(v.quote) } : null, back = v.proposal_token ? `/proposal/${v.proposal_token}` : v.project_id ? `/account/projects/${v.project_id}` : "/account"
  const rows: Array<[string, string]> = [["Invoice", v.number], ["For", v.label], ...(v.project ? [["Project", `${v.project} ${v.project_name}`] as [string, string]] : v.lines.map((l): [string, string] => [l.label, money(l.cents, v.currency)])), ["Amount", money(v.subtotal_cents, v.currency)],
    ...(v.tax_cents > 0 ? [["HST", money(v.tax_cents, v.currency)] as [string, string]] : []), ["Total", money(v.total_cents, v.currency)],
    ...(v.paid_cents > 0 && v.status !== "paid" ? [["Already paid", money(v.paid_cents, v.currency)] as [string, string], ["Still due", money(v.due_cents, v.currency)] as [string, string]] : [])]
  const coins = v.offered.map((c) => ({ code: c.code, label: `${c.symbol} on ${chainName(c.chain)}` }))
  const live = q && ["open", "seen"].includes(q.status) && v.status === "open"
  const fresh = !q || ["expired", "underpaid", "lapsed"].includes(q.status)
  const uri = q ? quoteLink(q) : null, again = renew(v)
  const go = <Link href={back} className={RED}>{v.proposal_token ? "Back to my proposal" : v.project_id ? "Back to my project" : "Open my account"}</Link>
  return (
    <InnerPage title={v.status === "paid" ? "Invoice paid" : `Pay invoice ${v.number}`} kicker="Payment" crumbs={[["Home", "/"], ["Account", "/account"], ["Payment"]]}>
      <dl className="rounded-xl border border-white/10 bg-white/[0.03] p-5 divide-y divide-white/10 font-mono text-sm">{rows.map(([k, val]) => <div key={k} className="flex justify-between gap-6 py-2"><dt className="text-white/60 whitespace-nowrap">{k}</dt><dd className="text-white text-right">{val}</dd></div>)}</dl>

      {v.status === "paid" ? <div role="status" data-testid="paid" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 font-mono text-emerald-100 space-y-3">
          <p>{v.total_cents > 0 ? `Paid: ${money(v.total_cents, v.currency)}. Thank you. Your receipt is in your email.` : "The price went down, so nothing is due on this invoice."}</p>
          {v.extras.map((x, i) => <p key={i} data-testid="extra">{overLine(x)}</p>)}
          {go}</div>
        : v.status !== "open" ? <div className="space-y-4" data-testid="not-due"><p role="status" className="font-mono text-white/80">{NOT_DUE}</p>{go}</div>
        : inApp ? <section className={box} data-testid="pay-in-browser"><p className="font-mono text-white/80">Crypto payments are made on our website, not in the app. Open this page in your phone's browser or on a computer:</p>
            <p className="flex items-center gap-2 font-mono text-sm"><span className="break-all text-white">{`${env.appUrl}/pay/${token}`}</span><Copy value={`${env.appUrl}/pay/${token}`} label="payment page address" /></p>
            <a href={`${env.appUrl}/pay/${token}`} target="_blank" rel="noopener noreferrer" className={RED}>Open in the browser</a></section>
        : v.link_expired ? <div className="space-y-4" data-testid="link-over"><p role="status" className="font-mono text-white/80">{LINK_OVER}</p>{go}</div>
        : <>
          {q && WAITING.includes(q.status) && <AutoRefresh seconds={20} />}
          {live && q && <section className={box} aria-labelledby="send" data-testid="quote">
            <h2 id="send" className="text-xl font-sans font-bold text-white">{q.status === "seen" ? "Your transfer is on its way" : `Send ${q.amount} ${q.symbol} on ${chainName(q.chain)}`}</h2>
            {q.status === "seen" ? <p role="status" className="font-mono text-emerald-200" data-testid="seen">We see your transfer. Do not send it again. It is confirming on the network: {Math.min(...q.transfers.filter((t) => t.status === "seen").map((t) => t.confirmations), q.confirmations)} of {q.confirmations} confirmations. This page updates by itself.</p>
              : <p className="font-mono text-white/80">Send exactly this amount{q.derived ? "" : ": its last digits tell us the payment is yours"}. The amount is held until {time(q.expires_at)}<TimeLeft until={q.expires_at} />.</p>}
            {q.status !== "seen" && <><p className="rounded-md border border-amber-400/40 bg-amber-400/10 p-3 font-mono text-sm text-amber-100" data-testid="network-warning">{networkWarning(q)}</p>
            <div className="grid gap-5 sm:grid-cols-[auto_1fr] items-start">
              <div className="space-y-2"><QrPick key={q.address + q.amount_units} pay={uri ? qrSvg(uri) : null} address={qrSvg(q.address)} alt={`QR code for ${chainName(q.chain)}`} />
                {uri && <a href={uri} data-testid="open-wallet" className="sm:hidden flex items-center justify-center min-h-11 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Open in my wallet</a>}</div>
              <dl className="space-y-3 font-mono text-sm min-w-0">
                <div><dt className="text-white/60">Amount</dt><dd className="flex items-center gap-2"><span className="text-lg text-white break-all" data-testid="amount">{q.amount} {q.symbol}</span><Copy value={q.amount} label="amount" /></dd></div>
                <div><dt className="text-white/60">To this {chainName(q.chain)} address{q.derived ? " (yours alone for this invoice)" : ""}</dt><dd className="flex items-center gap-2"><span className="text-white break-all" data-testid="address">{q.address}</span><Copy value={q.address} label="address" /></dd></div>
                <div><dt className="text-white/60">Network</dt><dd className="text-white">{chainName(q.chain)}</dd></div>
                {q.rate_source !== "peg" && <div><dt className="text-white/60">Rate held</dt><dd className="text-white">{rateLine(q)}</dd></div>}
              </dl>
            </div></>}
            {q.transfers.length > 0 && <ul className="space-y-1 text-xs font-mono text-white/70">{q.transfers.map((t) => { const u = txUrl(q.chain, t.tx_hash); return <li key={t.tx_hash}>{t.amount} {q.symbol}, {t.status === "confirmed" ? "confirmed" : `${t.confirmations} of ${q.confirmations} confirmations`}{u ? <> (<a href={u} target="_blank" rel="noopener noreferrer" className="underline">view</a>)</> : null}</li> })}</ul>}
            {q.status !== "seen" && <><p className="text-sm font-mono text-white/80">{checkLine(q)}</p>
            <p className="text-xs font-mono text-white/60">{FEES}</p></>}
            {env.dataMode === "fake" && <TestWallet link={token} />}
          </section>}

          {q?.status === "underpaid" && <p role="status" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-4 font-mono text-amber-100" data-testid="underpaid">{underLine(q, money(v.due_cents, v.currency))}</p>}
          {q?.status === "expired" && <p role="status" className="rounded-md border border-white/15 bg-white/5 p-4 font-mono text-white/80">{EXPIRED}</p>}
          {!q && again && <p role="status" className="rounded-md border border-white/15 bg-white/5 p-4 font-mono text-white/80" data-testid="moved">{MOVED}</p>}

          {coins.length === 0 ? <p role="alert" className="font-mono text-white/80">Crypto payments are being set up. Reply to your email from us and we send you the details.</p>
            : (fresh || q?.status === "open") && <section className={box} aria-labelledby="coin">
              <h2 id="coin" className="text-xl font-sans font-bold text-white">{q?.status === "open" ? "Pay with another coin" : again ? "Get the amount to send" : "Pick a coin"}</h2>
              <p className="text-sm font-mono text-white/70">Stablecoins are priced one to one with the US dollar{v.currency === "usd" ? "" : ", converted to your invoice currency at today's rate"}. Other coins are priced at the market rate, held for the time shown.</p>
              <CoinPicker link={token} coins={coins} current={q?.asset_code ?? null} again={q?.status === "open"} renew={again} />
            </section>}
          <PayHelp link={token} />
        </>}
    </InnerPage>)
}
