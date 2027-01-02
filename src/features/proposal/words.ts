import { longDate, money } from '../../lib/money.ts'

// A proposal that is no longer open says what happened and what to press next (REQ-112): the same words on the proposal page and in the app.
export interface Shut { status: string; expires_at: string | null; asked?: boolean; newer?: string | null; project: { id: string; status: string } | null }
export interface ShutWords { text: string; ask: boolean; to: { href: string; label: string } | null }
export const ASK = 'Ask for a fresh proposal'
export const ASKED = 'We have your request. We email you a fresh proposal, on a new link.'
export function shutWords(v: Shut): ShutWords {
  if (v.project?.status === 'cancelled') return { text: 'This project was cancelled. Nothing is due on it.', ask: false, to: { href: `/account/projects/${v.project.id}`, label: 'Open my project' } }
  const what = v.status === 'withdrawn' ? 'We withdrew this proposal, so it cannot be signed. You owe nothing.' : `This proposal closed${v.expires_at ? ` on ${longDate(v.expires_at)}` : ''}. Nothing was signed and you owe nothing.`
  if (v.newer) return { text: `${what} There is a newer one for this project.`, ask: false, to: { href: `/proposal/${v.newer}`, label: 'Open the newer proposal' } }
  return v.asked ? { text: `${what} ${ASKED}`, ask: false, to: { href: '/contact', label: 'Write to us' } } : { text: what, ask: true, to: null }
}
/** The deposit as the proposal page asks for it: only what is left, and nothing while a transfer is on its way. */
export const depositLeft = (d: { total_cents: number; paid_cents?: number }): number => d.total_cents - (d.paid_cents ?? 0)
/** The price of a change, up, down or none. */
export const changePrice = (cents: number | null, currency: string): string => (!cents ? 'no charge' : cents < 0 ? `${money(-cents, currency)} less, before tax` : `${money(cents, currency)} before tax`)
/** For the person who decides a refund: what it is for, and what the client still owes on that project now. */
export const refundLine = (a: { credit?: boolean; owes_cents?: number; status: string; currency: string }): string | null => !a.credit || a.status !== 'waiting' ? null
  : `For a lower price.${a.owes_cents ? ` The client owes ${money(a.owes_cents, a.currency)} on this project now. Decline, and the lower price comes off that first.` : ''}`
/** A signed statement of work in a list of documents. Any other document keeps the name it has. */
export const SOW_DOCS: Record<string, string> = { signed_sow: 'Signed statement of work (certified copy)', signed_sow_other: 'Signed statement of work (signed another way)' }
/** For staff: when and how it was signed. */
export const signedLine = (x: { on: string; why?: string; by?: string | null }): string => `${longDate(x.on)}, another way${x.by ? ` (marked by ${x.by})` : ''}${x.why ? `: ${x.why}` : ''}`
