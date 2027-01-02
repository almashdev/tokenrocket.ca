"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { DbError } from "@/lib/db/repo"
import { env } from "@/lib/env"
import { linkTokenHash, newLinkToken } from "@/lib/link-token"
import { kickEmail } from "../email-pipeline"
import { door, doorAction } from "../staff-session"

// Staff steps that need more than one door call: sending a proposal (the link is made here, the database keeps its
// hash) and saving a proposal from the editor's rows. Refunds are plain door calls: nothing on this site sends funds.
const back = (path: string, r: { ok: boolean; message?: string }) => redirect(`${path}${path.includes("?") ? "&" : "?"}${r.ok ? "done=1" : `error=${encodeURIComponent(r.message ?? "That did not work.")}`}`)
const said = (e: unknown) => (e instanceof DbError ? e.message : "That did not work. Try again in a moment.")

/** The proposal editor posts rows: line_item_N, line_name_N, line_amount_N, line_qty_N, line_detail_N; ms_title_N, ms_week_N. */
export async function saveProposal(f: FormData): Promise<void> { return write(f, "proposal_save", {}) }
/** A proposal that is with the client: the same rows, saved as its next version on the same link. The email is on unless switched off. */
export async function updateProposal(f: FormData): Promise<void> { return write(f, "proposal_update", { message: String(f.get("message") ?? ""), tell: f.get("tell") === "on" }) }
async function write(f: FormData, name: "proposal_save" | "proposal_update", more: Record<string, unknown>): Promise<void> {
  const enquiry = String(f.get("enquiry_id") ?? "")
  const path = `/staff/proposals/${/^[0-9a-f-]{36}$/.test(enquiry) ? enquiry : ""}`
  const lines: Array<Record<string, string>> = [], milestones: Array<Record<string, string>> = []
  for (let i = 0; i < 40; i++) {
    const item = String(f.get(`line_item_${i}`) ?? ""), name = String(f.get(`line_name_${i}`) ?? "").trim(), amount = String(f.get(`line_amount_${i}`) ?? "").trim()
    if (item || name || amount) lines.push({ item_id: item, name, amount, qty: String(f.get(`line_qty_${i}`) ?? "1"), detail: String(f.get(`line_detail_${i}`) ?? "") })
    const t = String(f.get(`ms_title_${i}`) ?? "").trim()
    if (t) milestones.push({ title: t, week: String(f.get(`ms_week_${i}`) ?? "0") })
  }
  let r: { ok: boolean; message?: string } = { ok: true }
  try {
    await door("staff_do", name, { ...more, enquiry_id: enquiry, summary: String(f.get("summary") ?? ""), weeks: String(f.get("weeks") ?? ""), deposit_pct: String(f.get("deposit_pct") ?? ""),
      canadian: f.get("canadian") === "on", currency: String(f.get("currency") ?? ""), lines, milestones })
    if (more.tell) await kickEmail()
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

/** The link to the payment page of an open invoice, for the person who collects it. It opens that one invoice, and nothing else. */
export interface PayLinkState { ok: boolean; message: string; link?: string }
export async function payLink(_p: PayLinkState, f: FormData): Promise<PayLinkState> {
  const token = newLinkToken()
  try {
    const r = await door<{ days: number }>("staff_do", "invoice_link", { invoice_id: String(f.get("invoice_id") ?? ""), token_sha256: await linkTokenHash(token) })
    return { ok: true, message: `Send it to this client only. It works for ${r.days} days.`, link: `${env.appUrl}/pay/${token}` }
  } catch (e) { return { ok: false, message: said(e) } }
}

/** A step undone, backdated or passed by an Admin (0165). The database checks the reason, the day, the role and what the client was sent. */
export async function stepFix(v: { id: string; step: string; do: string; day: string; reason: string; tell: boolean; say: string; sent: number }): Promise<{ ok: boolean; message: string }> {
  const r = await doorAction("staff_do", "step_fix", { ...v })
  if (!r.ok) return r
  if (v.tell) await kickEmail().catch(() => undefined)
  revalidatePath(`/staff/projects/${v.id}`)
  return { ok: true, message: r.note ?? "Saved." }
}
