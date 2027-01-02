"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { DbError } from "@/lib/db/repo"
import { door } from "../staff-session"

// Admin > Marketing email (0166). The draft is saved first, then the button pressed does its part. The database checks every rule.
export interface DraftState { id?: string; message?: string }
const PAGE = "/admin/greetings", DRAFT = ["kind", "subject", "body", "button_label", "button_path"]
export async function campaignDraft(s: DraftState, form: FormData): Promise<DraftState> {
  const text = (k: string) => String(form.get(k) ?? ""), intent = text("intent")
  const call = (name: string, p: Record<string, unknown>) => door<{ id?: string; note: string }>("admin_do", name, p)
  let id = text("id"), r: { note: string }
  try {
    if (intent === "remove") r = await call("campaign_remove", { id })
    else {
      const saved = await call("campaign_save", { id, ...Object.fromEntries(DRAFT.map((k) => [k, text(k)])) })
      id = saved.id ?? id
      r = intent === "test" ? await call("campaign_test", { id }) : intent === "schedule" ? await call("campaign_schedule", { id, day: text("day"), hour: text("hour") }) : saved
    }
  } catch (e) { return { id: id || undefined, message: e instanceof DbError ? e.message : "That did not work. Try again." } }
  revalidatePath(PAGE)
  redirect(`${PAGE}?${intent === "remove" ? "" : `id=${id}&`}done=1&note=${encodeURIComponent(r.note)}`)
}
