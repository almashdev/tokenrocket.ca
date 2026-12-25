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
export const EXPIRED = 'The time for this amount is over. Already sent it? Do nothing: it still reaches us, and this page shows it. Not sent yet? Pick a coin for a fresh amount.'
export const OVER = 'We received more than the amount asked. We will write to you about the extra.'
export const HELP = { title: 'I paid, but it does not show here', lead: 'A transfer shows here within a few minutes. If it does not, or if you used another network, coin or amount, tell us and Finance looks for it. Do not send it again.',
  tx: 'Transaction hash (your wallet shows it)', note: 'What happened (optional)', send: 'Ask Finance to look', done: 'Thank you. Finance is looking for it and answers on your project page and by email.' }
