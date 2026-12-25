import { chainName } from '../../lib/crypto/chains.ts'
import { longDate } from '../../lib/money.ts'

// The client portal's words, shared by the website pages and the app's view documents (src/server/mobile-views/account-build.ts).
export const STATUS: Record<string, string> = { accepted: "Booked: sign the statement of work", signed: "Signed: deposit to pay", deposit_paid: "Starting", live: "In progress", delivered: "Delivered", closed: "Closed", cancelled: "Cancelled" }
/** What each update says in the account (the same moment the email was about). */
export const UPDATE: Record<string, (v: Record<string, unknown>) => string> = {
  proposal_ready: (v) => `Your proposal for ${String(v.project_name ?? "")} is ready.`,
  proposal_reminder: () => "Your proposal closes soon.",
  proposal_start_near: (v) => v.late ? "Your proposal waits for your signature. The work should start now." : `Sign your proposal by ${longDate(String(v.start_by ?? ""))} to start in time.`,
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
  client_staff_message: (v) => `${String(v.from ?? "The team")} wrote to you.`,
  report_ready: (v) => v.correction ? `We corrected your results report: ${String(v.correction)}` : `Your results for the week of ${longDate(v.week_start)} are ready.`,
  case_study_ready: () => "A case study waits for your approval. Nothing is published without it.",
  crypto_dropped: (v) => `Your transfer for ${String(v.invoice ?? "")} left the network before it confirmed. Check your wallet: the invoice is still due.`,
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
