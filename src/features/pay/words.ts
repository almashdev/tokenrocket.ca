import { payLink, shortAddress } from '../../lib/crypto/amount.ts'
import { chainName } from '../../lib/crypto/chains.ts'

// The payment page's facts and words, shared by the website page and the app's view document.
export interface PayQuote { asset_code: string; symbol: string; chain: string; name: string; decimals: number; contract?: string | null; address: string; amount_units: string; amount: string; received: string; derived: boolean; rate: string
  rate_source: string; currency: string; due_cents: number; status: string; late: boolean; expires_at: string; confirmations: number; transfers: Array<{ tx_hash: string; amount: string; confirmations: number; status: string }> }

/** The payment link of a quote (null on Tron): what the QR code holds and what "Open in my wallet" opens. */
export const quoteLink = (q: PayQuote): string | null => payLink({ chain: q.chain, address: q.address, contract: q.contract ?? null, units: BigInt(q.amount_units), decimals: q.decimals })
/** The page reads an amount past its time as expired at once; the database's own tick follows within minutes. */
export const quoteStatus = (q: PayQuote, now = Date.now()): string => (q.status === 'open' && Date.parse(q.expires_at) <= now ? 'expired' : q.status)
/** While one of these holds, money may still arrive: the page keeps reading. */
export const WAITING = ['open', 'seen', 'expired', 'underpaid']
export const rateLine = (q: PayQuote) => `1 ${q.symbol} = ${q.currency.toUpperCase()} ${q.rate.includes('.') ? q.rate.replace(/0+$/, '').replace(/\.$/, '') : q.rate}`
export const checkLine = (q: PayQuote) => `Before you confirm, check that your wallet shows ${q.amount} ${q.symbol} to ${shortAddress(q.address)} on ${chainName(q.chain)}.`
export const networkWarning = (q: PayQuote) => `Send only ${q.symbol}, and only on the ${chainName(q.chain)} network. On another network, or in another coin, it does not reach this invoice and can be lost.`
export const FEES = "Network fees are on top. If your wallet or exchange takes its fee out of the amount, send a little more so the full amount arrives. Send from a wallet or exchange account in your own name or your company's."
export const EXPIRED = 'The time for this amount is over. Already sent it? Do nothing: it still reaches us, and this page shows it. Not sent yet? Get a fresh amount.'
export interface Extra { extra: string; received: string; asked: string }
/** An overpayment: what arrived, what was asked, and what happens with the rest. */
export const overLine = (x: Extra) => `We received ${x.received}: ${x.extra} more than the ${x.asked} asked. This invoice is paid. We write to you about the extra.`
export const underLine = (q: PayQuote, left: string) => `We received ${q.received} ${q.symbol}, less than the ${q.amount} ${q.symbol} asked, and credited it. ${left} is still due.`
export const MOVED = 'What is due changed, so the amount you saw before no longer fits. Already sent it? Do nothing: it still reaches us, and this page shows it. Not sent yet? Get a fresh amount.'
export const NOT_DUE = 'This invoice is no longer due. There is nothing to pay here.'
export const LINK_OVER = 'This payment link has run out. Nothing was charged. Open the invoice again and press Pay for a fresh one.'
/** One press to a fresh amount in the coin the client had: after an amount ran out, came short, or no longer fits. */
export function renew(v: { quote: PayQuote | null; moved?: string | null; offered: Array<{ code: string; chain: string; symbol: string }> }, now = Date.now()): { code: string; label: string } | null {
  const status = v.quote ? quoteStatus(v.quote, now) : '', code = ['expired', 'underpaid', 'lapsed'].includes(status) ? v.quote!.asset_code : v.quote ? null : v.moved, c = v.offered.find((x) => x.code === code)
  return c ? { code: c.code, label: `${status === 'underpaid' ? 'Pay the rest' : 'Get a fresh amount'} in ${c.symbol} on ${chainName(c.chain)}` } : null
}
export const HELP = { title: 'I paid, but it does not show here', lead: 'A transfer shows here within a few minutes. If it does not, or if you used another network, coin or amount, tell us and Finance looks for it. Do not send it again.',
  tx: 'Transaction hash (your wallet shows it)', note: 'What happened (optional)', send: 'Ask Finance to look', done: 'Thank you. Finance is looking for it and answers on your project page and by email.' }
