"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { safeNext } from "@almash/kit/security"
import { door, doorAction, requireStaff } from "../staff-session"
import { requestHubCall } from "@almash/kit/comms"
import { env } from "@/lib/env"
import { DbError } from "@/lib/db/repo"

// One server action for every staff form. The form names the door call; app.door holds the allow-list and the rules,
// so nothing here decides what a person may do. The answer comes back on the same page in plain words.
const NAMES = /^[a-z_]{3,40}$/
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
    else params[key] = typeof params[key] === "string" ? `${params[key] as string},${v}` : v   // a group of tick boxes arrives as one comma list
  }
  const r = NAMES.test(name) ? await doorAction(call, name, params) : { ok: false as const, message: "That action is not available." }
  revalidatePath(back.split("?")[0]!)
  const sep = back.includes("?") ? "&" : "?"
  redirect(r.ok ? `${back}${sep}done=1` : `${back}${sep}error=${encodeURIComponent(r.message)}`)
}

/** Call on the shared line (r44 port, kit 0.1.4): the call is placed in the Almash hub's browser phone from the shared
 *  number, never the staff member's own. The number is read on the server (Sales: only a lead they claimed). */
export async function callLead(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "")
  const back = safeNext(String(form.get("back") ?? ""), "/staff/leads")
  const sep = back.includes("?") ? "&" : "?"
  const s = await requireStaff()
  let t: { phone: string; name: string | null; about: { kind: string; id: string } }
  try { t = await door("staff_read", "lead_call", { id }) }
  catch (e) { redirect(`${back}${sep}error=${encodeURIComponent(e instanceof DbError ? e.message : "That did not work. Try again.")}`) }
  const k = env.hubKey
  const r = await requestHubCall(env.hubInternalUrl && k ? { base: env.hubInternalUrl, keyId: k.id, secret: k.secret } : null, { to: t.phone, staffId: s.id, about: t.about, name: t.name })
  if (!r.ok) redirect(`${back}${sep}error=${encodeURIComponent(r.message)}`)
  redirect(r.url)
}
