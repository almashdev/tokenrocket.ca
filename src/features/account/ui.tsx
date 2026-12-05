import type { ReactNode } from "react"
import { clientAct } from "@/server/actions/client"
import { chainName } from "@/lib/crypto/chains"

// The client portal's building blocks, in the site's look.
export const BOX = "rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-3"
export const H1 = "text-3xl font-sans font-extrabold text-white"
export const H2 = "text-xl font-sans font-bold text-white"
export const BTN = "inline-flex items-center justify-center min-h-11 px-5 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold"
export const BTN_QUIET = "inline-flex items-center justify-center min-h-11 px-5 rounded-md border border-white/20 text-white text-sm font-sans font-semibold hover:bg-white/5"
export const INPUT = "min-h-11 w-full rounded-md bg-white/5 border border-white/15 px-3 text-white font-mono text-sm"
export const STATUS: Record<string, string> = { accepted: "Booked: sign the statement of work", signed: "Signed: deposit to pay", deposit_paid: "Starting", live: "In progress", delivered: "Delivered", closed: "Closed", cancelled: "Cancelled" }

/** A client write: the kind, its fields, and where to come back to. */
export function Act({ kind, back, fields, children, className }: { kind: string; back: string; fields?: Record<string, string>; children: ReactNode; className?: string }) {
  return (
    <form action={clientAct} className={className}>
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="back" value={back} />
      {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
    </form>)
}
const DONE: Record<string, string> = { message: "Message sent. The team is told at once.", change: "Change sent. We price it and you accept or decline it here.", change_answer: "Thank you. Your answer is saved.",
  milestone_answer: "Thank you. Your answer is with the team.", terms: "Thank you. The terms are accepted.", profile: "Profile saved.", delete: "Your request is with us. We confirm by email once the account is closed." }
export function Said({ q }: { q: { error?: string; done?: string } }) {
  if (q.error) return <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>
  if (q.done) return <p role="status" className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-mono text-emerald-200">{DONE[q.done] ?? "Saved."}</p>
  return null
}
/** What each update says in the account (the same moment the email was about). */
export const UPDATE: Record<string, (v: Record<string, unknown>) => string> = {
  proposal_ready: (v) => `Your proposal for ${String(v.project_name ?? "")} is ready.`,
  proposal_reminder: () => "Your proposal closes soon.",
  proposal_expired: () => "Your proposal closed. Reply to the email and we send a fresh one.",
  proposal_withdrawn: () => "We withdrew a proposal.",
  proposal_accepted: (v) => `You accepted the proposal. ${String(v.number ?? "")} is booked.`,
  sow_signed: () => "The statement of work is signed. Your certified copy is under Documents.",
  invoice_ready: (v) => `New invoice ${String(v.invoice ?? "")}: ${String(v.label ?? "")}.`,
  payment_receipt: (v) => `Payment received for ${String(v.invoice ?? "")}. Thank you.`,
  crypto_awaiting: (v) => `Send ${String(v.amount ?? "")} ${String(v.coin ?? "")} on ${chainName(v.chain)} to pay ${String(v.invoice ?? "")}.`,
  crypto_seen: (v) => `We see your ${String(v.coin ?? "")} transfer for ${String(v.invoice ?? "")}. It is confirming on the network.`,
  crypto_underpaid: (v) => `We received ${String(v.received ?? "")} ${String(v.coin ?? "")} for ${String(v.invoice ?? "")}, less than the amount asked. The rest is still due.`,
  crypto_overpaid: (v) => `We received more than asked for ${String(v.invoice ?? "")}. We will be in touch about the extra.`,
  crypto_quote_expired: (v) => `The amount held for ${String(v.invoice ?? "")} has expired. Open the invoice for a fresh one.`,
  refund_issued: (v) => `A refund was sent for ${String(v.invoice ?? "")}${v.tx_hash ? `, transaction ${String(v.tx_hash).slice(0, 12)}...` : ""}.`,
  balance_overdue: (v) => `Invoice ${String(v.invoice ?? "")} is past its due date.`,
  scope_change_quoted: () => "A change is priced and waits for your answer.",
  milestone_done: (v) => `Done: ${String(v.milestone ?? "a milestone")}.`,
  deliverable_ready: (v) => `Ready for your approval: ${String(v.milestone ?? "a deliverable")}.`,
  project_started: () => "Work has started.",
  project_delivered: () => "Your project is delivered.",
  project_cancelled: () => "The project was cancelled.",
  review_request: () => "Please tell us how the project went.",
  referral_reward_owed: (v) => `Your referral reward is recorded: ${String(v.amount_cents ? Number(v.amount_cents) / 100 : "")} ${String(v.currency ?? "").toUpperCase()}.`,
  referral_reward_paid: () => "Your referral reward was sent.",
  client_staff_message: (v) => `${String(v.from ?? "The team")} wrote to you.`
}
