"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { linkTokenHash, newLinkToken } from "@almash/kit/payments"
import { DbError, rpc } from "@/lib/db/repo"
import { payments } from "@/integrations/payments"
import { kickEmail } from "../email-pipeline"
import { door } from "../staff-session"

// Staff steps that need more than one door call: sending a proposal (the link is made here, the database keeps its
// hash), saving a proposal from the editor's rows, and refunds (the database decides, then the processor is asked).
const back = (path: string, r: { ok: boolean; message?: string }) => redirect(`${path}${path.includes("?") ? "&" : "?"}${r.ok ? "done=1" : `error=${encodeURIComponent(r.message ?? "That did not work.")}`}`)
const said = (e: unknown) => (e instanceof DbError ? e.message : "That did not work. Try again in a moment.")

/** The proposal editor posts rows: line_item_N, line_name_N, line_amount_N, line_qty_N, line_detail_N; ms_title_N, ms_week_N. */
export async function saveProposal(f: FormData): Promise<void> {
  const enquiry = String(f.get("enquiry_id") ?? "")
  const path = `/staff/proposals/${/^[0-9a-f-]{36}$/.test(enquiry) ? enquiry : ""}`
  const lines: Array<Record<string, string>> = [], milestones: Array<Record<string, string>> = []
  for (let i = 0; i < 12; i++) {
    const item = String(f.get(`line_item_${i}`) ?? ""), name = String(f.get(`line_name_${i}`) ?? "").trim(), amount = String(f.get(`line_amount_${i}`) ?? "").trim()
    if (item || name || amount) lines.push({ item_id: item, name, amount, qty: String(f.get(`line_qty_${i}`) ?? "1"), detail: String(f.get(`line_detail_${i}`) ?? "") })
    const t = String(f.get(`ms_title_${i}`) ?? "").trim()
    if (t) milestones.push({ title: t, week: String(f.get(`ms_week_${i}`) ?? "0") })
  }
  let r: { ok: boolean; message?: string } = { ok: true }
  try {
    await door("staff_do", "proposal_save", { enquiry_id: enquiry, summary: String(f.get("summary") ?? ""), weeks: String(f.get("weeks") ?? ""), deposit_pct: String(f.get("deposit_pct") ?? ""),
      canadian: f.get("canadian") === "on", currency: String(f.get("currency") ?? ""), lines, milestones })
  } catch (e) { r = { ok: false, message: said(e) } }
  revalidatePath(path)
  back(path, r)
}

export async function sendProposal(f: FormData): Promise<void> {
  const id = String(f.get("id") ?? ""), path = String(f.get("back") ?? "/staff/enquiries").replace(/[^A-Za-z0-9/_-]/g, "")
  const token = newLinkToken()
  let r: { ok: boolean; message?: string } = { ok: true }
  try { await door("staff_do", "proposal_send", { id, token, token_sha256: await linkTokenHash(token) }); await kickEmail() } catch (e) { r = { ok: false, message: said(e) } }
  revalidatePath(path)
  back(path, r)
}

interface Ready { ready: boolean; declined?: boolean; ask_id?: string; intent_id?: string | null; charge_id?: string | null; amount_cents?: number; number?: string; key?: string; kind?: string }

/** Ask for a refund (Finance or an Admin) or decide one (an Admin who did not ask). Then the processor is asked. */
export async function refundAct(f: FormData): Promise<void> {
  const decide = f.get("action") === "decide"
  const path = String(f.get("back") ?? "/staff/approvals").replace(/[^A-Za-z0-9/_-]/g, "")
  let ready: Ready
  try {
    ready = decide ? await door<Ready>("admin_do", "refund_decide", { id: String(f.get("id") ?? ""), approve: f.get("approve") === "true" })
      : await door<Ready>("staff_do", "refund_ask", { payment_id: String(f.get("payment_id") ?? ""), amount: String(f.get("amount") ?? "").slice(0, 20), reason: String(f.get("reason") ?? "").slice(0, 500) })
  } catch (e) { return back(path, { ok: false, message: said(e) }) }
  if (!ready.ready) { revalidatePath(path); return back(path, { ok: true }) }
  // a payment recorded by hand is sent back outside the processor (Finance sends it, the record is written here)
  if (ready.kind === "manual") { await rpc("refund_result", { p: { id: ready.ask_id, ok: true } }); revalidatePath(path); return back(path, { ok: true }) }
  let message: string | null = null
  try {
    const out = await payments().adapter.refund({ paymentIntentId: ready.intent_id ?? null, chargeId: ready.charge_id ?? null, amountCents: ready.amount_cents ?? 0, idempotencyKey: ready.key ?? `refund:${ready.ask_id}`,
      metadata: { reference: ready.number ?? "", refund_ask_id: ready.ask_id ?? "" } })
    const ok = out.status !== "failed" && out.status !== "canceled"
    if (ok) await rpc("refund_event", { p: { refund_id: out.id, status: out.status, amount: out.amountCents, intent_id: ready.intent_id ?? null, charge_id: ready.charge_id ?? null } })
    await rpc("refund_result", { p: { id: ready.ask_id, ok, error: out.failureReason } })
    if (!ok) message = "The payment provider refused the refund. Nothing was refunded."
  } catch {
    await rpc("refund_result", { p: { id: ready.ask_id, ok: false, error: "The payment provider did not answer." } }).catch(() => undefined)
    message = "The payment provider did not answer, so nothing was refunded. Ask again in a moment."
  }
  await kickEmail()
  revalidatePath(path)
  back(path, message ? { ok: false, message } : { ok: true })
}
