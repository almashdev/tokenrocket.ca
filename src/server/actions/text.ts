"use server"

import { randomUUID } from "node:crypto"
import { redirect } from "next/navigation"
import { DbError } from "@/lib/db/repo"
import { hubPost } from "../hub"
import { door } from "../staff-session"

// A text to a lead. It leaves only through the hub's comms gateway (the hub holds the Quo key, checks the number is
// ours, keeps quiet hours and STOP). It is signed with the staff member's first name, never a business name.
export async function sendLeadText(form: FormData): Promise<void> {
  const id = String(form.get("id") ?? "")
  const body = String(form.get("body") ?? "").replace(/\s+/g, " ").trim()
  const back = `/staff/leads/${/^[0-9a-f-]{36}$/.test(id) ? id : ""}`
  const fail = (m: string): never => redirect(`${back}?error=${encodeURIComponent(m)}`)
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect("/staff/leads")
  if (body.length < 2) fail("Write the text first.")
  if (body.length > 600) fail("Keep the text under 600 characters.")
  let t: { phone: string; from: string | null; signature: string | null }
  try { t = await door("staff_read", "lead_text_target", { id }) } catch (e) { return fail(e instanceof DbError ? e.message : "That did not work. Try again.") }
  if (!t.from) fail("The shared number has not arrived from the Almash hub yet. Texts start once it has.")
  try {
    await hubPost("/internal/v1/comms/text", { from_number_id: t.from, to: t.phone, body: t.signature ? `${body} - ${t.signature}` : body, idempotency_key: randomUUID() })
  } catch { fail("The text could not be handed to the phone line just now. Nothing was sent: try again in a minute.") }
  await door("staff_do", "lead_text_sent", { id })
  redirect(`${back}?done=1`)
}
