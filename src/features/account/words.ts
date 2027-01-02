import { chainName } from '../../lib/crypto/chains.ts'
import { longDate, money } from '../../lib/money.ts'

// The client portal's words, shared by the website pages and the app's view documents (src/server/mobile-views/account-build.ts).
export const STATUS: Record<string, string> = { accepted: "Booked: sign the statement of work", signed: "Signed: deposit to pay", deposit_paid: "Starting", live: "In progress", delivered: "Delivered", closed: "Closed", cancelled: "Cancelled" }
/** What each update says in the account (the same moment the email was about). */
export const UPDATE: Record<string, (v: Record<string, unknown>) => string> = {
  proposal_ready: (v) => `Your proposal for ${String(v.project_name ?? "")} is ready.`,
  proposal_reminder: () => "Your proposal closes soon.",
  proposal_start_near: (v) => v.late ? "Your proposal waits for your signature. The work should start now." : `Sign your proposal by ${longDate(String(v.start_by ?? ""))} to start in time.`,
  proposal_expired: () => "Your proposal closed. Open it to ask for a fresh one.",
  proposal_updated: (v) => `We changed your proposal${v.total_cents ? `: the total is now ${money(v.total_cents, v.currency)}` : ""}. Your link shows the new version.`,
  proposal_withdrawn: () => "We withdrew a proposal. You owe nothing on it.",
  proposal_accepted: (v) => `You accepted the proposal. ${String(v.number ?? "")} is booked.`,
  sow_signed: (v) => `The statement of work is signed. Your ${v.outside_on ? "signed" : "certified"} copy is under Documents.`,
  invoice_ready: (v) => `New invoice ${String(v.invoice ?? "")}: ${String(v.label ?? "")}.`,
  payment_receipt: (v) => `Payment received for ${String(v.invoice ?? "")}. Thank you.`,
  invoice_credited: (v) => `We took ${money(v.amount_cents, v.currency)} off invoice ${String(v.invoice ?? "")}: ${String(v.reason ?? "")}`,
  payment_corrected: (v) => v.to_invoice ? `We moved a payment from ${String(v.invoice ?? "")} to ${String(v.to_invoice)}.` : `We took a payment off ${String(v.invoice ?? "")} that was recorded by mistake.`,
  crypto_awaiting: (v) => `Send ${String(v.amount ?? "")} ${String(v.coin ?? "")} on ${chainName(v.chain)} to pay ${String(v.invoice ?? "")}.`,
  crypto_seen: (v) => `We see your ${String(v.coin ?? "")} transfer for ${String(v.invoice ?? "")}. It is confirming on the network.`,
  crypto_underpaid: (v) => `We received ${String(v.received ?? "")} ${String(v.coin ?? "")} for ${String(v.invoice ?? "")}, less than the amount asked. The rest is still due.`,
  crypto_overpaid: (v) => `We received more than asked for ${String(v.invoice ?? "")}. It is paid, and we write to you about the extra.`,
  crypto_quote_expired: (v) => `The amount held for ${String(v.invoice ?? "")} has expired. Open the invoice for a fresh one.`,
  refund_issued: (v) => `A refund was sent for ${String(v.invoice ?? "")}${v.tx_hash ? `, transaction ${String(v.tx_hash).slice(0, 12)}...` : ""}.`,
  payment_reminder: (v) => `A reminder: invoice ${String(v.invoice ?? "")} is open. ${money(v.amount_cents, v.currency)} is still due.`,
  balance_overdue: (v) => `Invoice ${String(v.invoice ?? "")} is past its due date.`,
  scope_change_quoted: () => "A change is priced and waits for your answer.",
  scope_change_reminder: () => "The price of a change closes soon. Answer it on your project.",
  scope_change_expired: () => "The price of a change closed with no answer. Your project goes on as it was.",
  project_price_changed: (v) => `${Number(v.change_cents) < 0 ? "The price went down" : "The price changed"}: it is now ${money(v.price_cents, v.currency)}.${Number(v.back_cents) > 0 ? ` ${money(v.back_cents, v.currency)} goes back to you.` : ""}`,
  milestone_done: (v) => `Done: ${String(v.milestone ?? "a milestone")}.`,
  deliverable_ready: (v) => `Ready for your approval: ${String(v.milestone ?? "a deliverable")}.`,
  project_started: () => "Work has started.",
  project_delivered: () => "Your project is delivered.",
  project_step_corrected: (v) => `A correction on your project: ${String(v.say ?? "")}`,
  project_cancelled: () => "The project was cancelled.",
  review_request: () => "Please tell us how the project went.",
  referral_reward_owed: (v) => `Your referral reward is recorded: ${String(v.amount_cents ? Number(v.amount_cents) / 100 : "")} ${String(v.currency ?? "").toUpperCase()}.`,
  referral_reward_paid: () => "Your referral reward was sent.",
  client_staff_message: (v) => `${String(v.from ?? "The team")} wrote to you.`,
  report_ready: (v) => v.correction ? `We corrected your results report: ${String(v.correction)}` : `Your results for the week of ${longDate(v.week_start)} are ready.`,
  case_study_ready: () => "A case study waits for your approval. Nothing is published without it.",
  crypto_dropped: (v) => `Your transfer for ${String(v.invoice ?? "")} left the network before it confirmed. Check your wallet: the invoice is still due.`,
  client_joined: (v) => `Your second account (${String(v.other ?? "")}) is now part of this one.`,
  account_security_notice: (v) => v.event === "second_contact" ? "The second contact on your account changed." : v.event === "delete_asked" ? "You asked to delete your account." : "There was a new sign-in to your account.",
  push_stopped: () => "Phone alerts stopped. Open the app to turn them on again.",
  client_data_check: () => "Please check a detail on your account."
}

export const WAITING_WORDS: Record<string, string> = { milestone: "Approve", change: "Answer the price for", case_study: "Read the case study", sign: "Sign the statement of work for" }
export interface Waiting { kind: string; title: string; token?: string | null }
/** The page where a waiting item is answered. */
export const waitingUrl = (w: Waiting, project: string): string => (w.kind === "case_study" && w.token ? `/approve/${w.token}` : w.kind === "sign" && w.token ? `/proposal/${w.token}` : `/account/projects/${project}#${w.kind === "change" ? "chg" : "ms"}`)
/** What a client write says when it saved. */
export const DONE: Record<string, string> = { message: "Message sent. The team is told at once.", change: "Change sent. We price it and you accept or decline it here.", change_answer: "Thank you. Your answer is saved.",
  milestone_answer: "Thank you. Your answer is with the team.", terms: "Thank you. The terms are accepted.", profile: "Profile saved.", delete_sent: "We emailed you a link. Open it to delete the account." }
/** Where one invoice stands. */
export const invoiceLine = (i: { status: string; total_cents: number; paid_cents: number; due_on: string }, project: string, currency: string): string =>
  i.status === "paid" ? (i.total_cents > 0 ? "Paid" : "Nothing due: the price went down") : project === "cancelled" ? "Not due: the project was cancelled" : `${i.paid_cents > 0 ? `${money(i.paid_cents, currency)} paid, the rest is due` : "Due"} ${longDate(i.due_on)}`

/** The second address of two joined accounts (0165), on the page and in the app. */
export const JOIN_ASK = "We joined two accounts of yours into one. Press the button to confirm this email address. Then you can sign in with it too."
export const JOINED = "From now on you can sign in with this email address too. It opens your one account."
