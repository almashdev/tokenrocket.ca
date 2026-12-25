import type { OwedRow } from '@almash/kit/payments/owed'
import { chainName } from '../../lib/crypto/chains.ts'
import { money } from '../../lib/money.ts'

// "Still to pay" (REQ-112): the rows of app.client_owed as the kit's list draws them, and the money of one project. Shared by the
// account pages and the app's view documents. The database decides what is open and how much; here are only the words.
export interface Seen { amount: string; chain: string; confirmations: number; needed: number }
export interface Owed { invoice_id: string; project_id: string; number: string; label: string; project_name: string; currency: string; cents: number; paid_cents: number; due_on: string | null; overdue: boolean
  sign_token: string | null; seen: Seen | null; offered: boolean; asked: boolean }
export interface Money { total_cents: number; later_cents: number; paid_cents: number; refunded_cents: number; back_cents: number; extras: string[] }

/** A transfer on the chain that is not confirmed yet. */
export const seenLine = (s: Seen): string => `We see your transfer of ${s.amount} on ${chainName(s.chain)}: ${s.confirmations} of ${s.needed} confirmations. Do not send it again.`
/** One row for each open amount. `named` adds the project's name, for a list over several projects. */
export const owedRows = (list: readonly Owed[], named = false): OwedRow[] => list.map((o) => ({
  key: o.invoice_id, title: `${o.number} ${o.label}`, cents: o.cents, currency: o.currency, dueOn: o.due_on, overdue: o.overdue,
  note: [named ? o.project_name : '', o.paid_cents > 0 ? `${money(o.paid_cents, o.currency)} of it is paid.` : '', o.sign_token ? 'You sign the statement of work first, then you pay.' : '',
    o.asked ? 'You told us about a transfer. Finance looks for it and writes to you: do not send it again.' : ''].filter(Boolean).join(' · ') || undefined,
  href: o.sign_token ? `/proposal/${o.sign_token}` : null,
  how: o.seen ? seenLine(o.seen) : o.offered ? null : 'Crypto payments are being set up. Write to us on your project page and we send you the details.'
}))
/** The money of one project, line by line: only the lines that say something. */
export function moneyRows(m: Money, owed: readonly Owed[], currency: string): Array<[string, string]> {
  const due = owed.reduce((n, o) => n + o.cents, 0), line = (label: string, cents: number): Array<[string, string]> => (cents > 0 ? [[label, money(cents, currency)]] : [])
  return [['Price now, with every change', money(m.total_cents, currency)], ...line('Paid', m.paid_cents), ...line('Refunded', m.refunded_cents), ...line('Going back to you', m.back_cents), ...line('Still to pay now', due), ...line('Invoiced on delivery', m.later_cents)]
}
export const BACK = 'The price went down after you paid. We write to you to ask where to send the difference, and a person approves it first.'
export const extraLine = (amount: string): string => `You sent ${amount} more than asked. We write to you about it.`
