"use server"

import { revalidatePath } from "next/cache"
import { rpc, DbError } from "@/lib/db/repo"
import { fieldOf, parse, type SettingRow } from "@/features/portal/settings-model"
import { door, requireStaff } from "@/server/staff-session"

/** `errors`: by setting. `saved` counts saves, so the page can tell one save from the next. */
export interface SaveState { ok?: boolean; message?: string; errors?: Record<string, string>; saved: number }

/** One save for a section of Settings: only what was changed on the page is sent, all of it or none (admin_settings_save). */
export async function settingsSave(prev: SaveState, form: FormData): Promise<SaveState> {
  await requireStaff(true)
  const { rows } = await door<{ rows: SettingRow[] }>("admin_read", "settings")
  const values: Record<string, unknown> = {}, errors: Record<string, string> = {}
  for (const r of rows) {
    const was = form.get(`was.${r.key}`)
    if (was === null) continue
    const f = fieldOf(r), now = f.kind === "switch" ? String(form.get(r.key) === "on") : String(form.get(r.key) ?? "")
    if (now.replace(/\r\n/g, "\n") === String(was).replace(/\r\n/g, "\n")) continue
    const p = parse(f.kind, now, r.value)
    if (p.ok) values[r.key] = p.value; else errors[r.key] = p.message
  }
  if (Object.keys(errors).length) return { ok: false, message: "Nothing was saved. Check the marked lines.", errors, saved: prev.saved }
  if (!Object.keys(values).length) return { ok: true, message: "Nothing was changed.", saved: prev.saved }
  try { await door("admin_do", "settings_save", { values }) }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : "That did not save. Try again.", saved: prev.saved } }
  revalidatePath("/admin/settings")
  return { ok: true, message: "Saved.", saved: prev.saved + 1 }
}

/** The Admin's own email choices, one save for the list. The database checks each one again. */
export async function emailRulesSave(prev: SaveState, form: FormData): Promise<SaveState> {
  const me = await requireStaff(true)
  const changed = [...form.keys()].filter((k) => k.startsWith("was.") && form.get(k) !== form.get(k.slice(4))).map((k) => k.slice(4))
  if (!changed.length) return { ok: true, message: "Nothing was changed.", saved: prev.saved }
  try { for (const template of changed) await rpc("admin_email_rule_set", { p_by: me.id, p: { template, mode: String(form.get(template) ?? "") || null } }) }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : "That did not save. Try again.", saved: prev.saved } }
  revalidatePath("/admin/settings")
  return { ok: true, message: "Saved.", saved: prev.saved + 1 }
}
