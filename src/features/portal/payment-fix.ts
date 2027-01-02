import { shortWhen } from '../../lib/dates.ts'
import { money } from '../../lib/money.ts'

/** What was corrected on a payment (app.payment_mark), and the three ways to correct one: shared by the Payments page, the project page and the app. */
export interface Mark { was?: string; by?: string | null; at?: string; why?: string; became?: Array<{ invoice: string; amount_cents: number }>; tell?: string | null; from?: string | null }
export interface Fixable { id: string; reference: string; kind: string; amount_cents: number; refunded_cents: number; currency: string; recorded_by: string | null; mark?: Mark | null }
interface Target { number: string; client_name: string; currency: string; total_cents: number; paid_cents: number; takes?: boolean }

export const FIX_HELP = "Was it put on the wrong invoice? The old row stays on record with your reason, and both invoices and the books follow at once. The client is not emailed until you press Email the client."
export const kindWords = (y: Pick<Fixable, "reference" | "kind" | "recorded_by" | "mark" | "currency">): string => {
  const was = (k?: string) => (k === "manual" ? `by hand, ${y.recorded_by ?? ""}` : y.recorded_by ? `crypto, linked by ${y.recorded_by}` : "crypto")
  if (y.kind === "refund") return `refund sent${y.recorded_by ? `, ${y.recorded_by}` : ""}`
  if (y.kind !== "void") return `${was(y.kind)}${y.mark?.from ? (y.mark.from === y.reference ? ". What stayed after a split" : `. Moved from ${y.mark.from}`) : ""}`
  const to = (y.mark?.became ?? []).map((b) => `${money(b.amount_cents, y.currency)} is on ${b.invoice}`).join(", ")
  return `voided (${was(y.mark?.was)})${to ? `: ${to}` : ""}`
}
export const voidWords = (m: Mark | null | undefined): string => (m?.why ? `${m.by ?? "Staff"}, ${shortWhen(m.at)}: ${m.why}` : "")
/** A payment that stands and has no refund can be corrected; the database checks the rest. */
export const canFix = (y: Fixable): boolean => (y.kind === "manual" || y.kind === "crypto") && y.refunded_cents === 0
export const fixTargets = (open: Target[], y: Fixable): Array<[string, string]> =>
  open.filter((i) => i.takes && i.currency === y.currency && i.number !== y.reference).map((i) => [i.number, `${i.number} ${i.client_name}, ${money(i.total_cents - i.paid_cents, i.currency)} due`])
