"use server"

import { joinAccounts } from "@/server/client-join"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { safeNext } from "@almash/kit/security"
import { socialDecideInput } from "@almash/kit/social/model"
import { agentDo } from "../agents"
import { door, doorAction, requireStaff } from "../staff-session"
import { greetingForm } from "@almash/kit/greetings/model"
import { sendLeadEmail, type LeadEmailResult } from "@almash/kit/email"
import { DbError } from "@/lib/db/repo"
import { freshSite } from "@/lib/site"
import { investorDeps } from "../investor"

// One server action for every staff form. The form names the door call; app.door holds the allow-list and the rules,
// so nothing here decides what a person may do. The answer comes back on the same page in plain words.
const NAMES = /^(?!lead_email$|client_email$|client_join$|expense_add$|expense_receipt_add$)[a-z_]{3,40}$/   // an email to a lead or a client is made on the server (emailLead, emailClient), and so is the link when two accounts are joined (joinClients), and a receipt is stored first (saveExpense)
export async function act(form: FormData): Promise<void> {
  const call = form.get("call") === "admin_do" ? "admin_do" : "staff_do"
  const name = String(form.get("name") ?? "")
  const back = safeNext(String(form.get("back") ?? ""), "/staff")
  const params: Record<string, unknown> = {}
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("p.") || typeof v !== "string") continue
    const key = k.slice(2)
    if (key.endsWith(":json")) { try { params[key.slice(0, -5)] = JSON.parse(v) } catch { redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent("That value is not valid. Check the format and try again.")}`) } }
    else if (key.endsWith(":int")) params[key.slice(0, -4)] = Number.parseInt(v, 10)
    else if (key.endsWith(":percent")) params[key.slice(0, -8)] = Math.round(Number(v) * 100)
    else params[key] = typeof params[key] === "string" ? `${params[key] as string},${v}` : v   // a group of tick boxes arrives as one comma list
  }
  if (params.tell === "false,true") params.tell = "true"   // the "Tell the client by email" switch (TellSwitch): off sends false
  const r = NAMES.test(name) ? await doorAction(call, name, params) : { ok: false as const, message: "That action is not available." }
  if (r.ok && /^(page|plan)_/.test(name)) freshSite()   // a personal page goes on or off the site's lists at once
  revalidatePath(back.split("?")[0]!)
  const sep = back.includes("?") ? "&" : "?"
  redirect(r.ok ? `${back}${sep}done=1${r.note ? `&note=${encodeURIComponent(r.note)}` : ""}` : `${back}${sep}error=${encodeURIComponent(r.message)}`)
}


// The social plan's buttons (almash REQ-008, kit social): the kit checks the form, the door's social_decide decides.
export async function socialDecide(form: FormData): Promise<void> {
  const back = safeNext(String(form.get("back") ?? ""), "/staff/social")
  const sep = back.includes("?") ? "&" : "?"
  const p = socialDecideInput(form)
  const r = p.ok ? await doorAction("staff_do", "social_decide", p.value) : p
  revalidatePath("/staff/social")
  redirect(r.ok ? `${back}${sep}done=1` : `${back}${sep}error=${encodeURIComponent(r.message)}`)
}

// The Agents page's buttons (REQ-050), on /admin/agents and /staff/agents.
export async function agentDesk(form: FormData): Promise<void> {
  const s = await requireStaff()
  const back = s.role === "admin" ? "/admin/agents" : "/staff/agents"
  const r = await agentDo(s.id, form)
  revalidatePath(back)
  redirect(r.ok ? `${back}?done=1` : `${back}?error=${encodeURIComponent(r.message)}`)
}

/** Email a lead from the site (kit lead-email): the email is made here, never in the browser. */
export async function emailLead(id: string, v: { subject: string; body: string }): Promise<LeadEmailResult> {
  const me = await door<{ name: string }>("staff_read", "whoami")
  return sendLeadEmail({ brand: investorDeps().brand, id, subject: v.subject, body: v.body, from: me.name, send: (p) => door("staff_do", "lead_email", p), refusal: (e) => (e instanceof DbError ? e.message : null) })
}

/** Email a client from their project or their page (0165): the same box, sent into their one conversation in the inbox. */
export async function emailClient(id: string, v: { subject: string; body: string }): Promise<LeadEmailResult> {
  const me = await door<{ name: string }>("staff_read", "whoami")
  return sendLeadEmail({ brand: investorDeps().brand, id, subject: v.subject, body: v.body, from: me.name, send: (p) => door("staff_do", "client_email", p), refusal: (e) => (e instanceof DbError ? e.message : null) })
}

/** Join two accounts of one person (0165). The door checks the Admin, and that what moves is what the page said. */
export async function joinClients(f: FormData): Promise<void> {
  const v = { keep: String(f.get("keep") ?? ""), drop: String(f.get("drop") ?? ""), seen: String(f.get("seen") ?? ""), sure: f.get("sure") === "true" }
  let error = ""
  try { await joinAccounts((p) => door("admin_do", "client_join", p), v) } catch (e) { error = e instanceof DbError ? e.message : "The accounts were not joined. Try again in a moment." }
  if (error) redirect(`/admin/clients/${encodeURIComponent(v.keep)}/join?with=${encodeURIComponent(v.drop)}&error=${encodeURIComponent(error)}`)
  revalidatePath("/admin/clients")
  redirect(`/admin/clients?history=${encodeURIComponent(v.keep)}&done=1`)
}

/** Admin > Marketing email (REQ-045): the switch, or one holiday. The door checks the Admin and keeps the old value. */
export async function greetingSave(form: FormData): Promise<void> {
  const r = await doorAction("admin_do", "greeting_save", greetingForm(form))
  revalidatePath("/admin/greetings")
  redirect(r.ok ? "/admin/greetings?view=greetings&done=1" : `/admin/greetings?view=greetings&error=${encodeURIComponent(r.message)}`)
}
