"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { stepFix } from "@/server/actions/projects"
import { BTN, INPUT } from "@/features/portal/look"
import { longDate } from "@/lib/money"
import { QUIET, TELL_ABOUT, type StepFix } from "./step-fix"

const LABEL = "block space-y-1 text-sm font-mono text-white/80"
/** One change to one step. What was typed stays when the database refuses it, and the client is told only when the switch is on. */
export function StepFixForm({ s }: { s: StepFix }) {
  const router = useRouter(), [busy, go] = useTransition(), [said, setSaid] = useState("")
  const [v, set] = useState({ key: s.options.length === 1 ? s.options[0]!.key : "", day: "", reason: "", tell: false, say: "" })
  const o = s.options.find((x) => x.key === v.key)
  const missing = [!o && "what to change", o?.max && !v.day && "the day", v.reason.trim().length < 5 && "why", v.tell && !o?.tells && v.say.trim().length < 3 && "what the client reads"].filter(Boolean) as string[]
  const send = () => go(async () => {
    if (missing.length) return setSaid(`Still missing: ${missing.join(", ")}.`)
    const r = await stepFix({ id: s.id, step: s.milestone?.id ?? "project", do: v.key, day: o?.max ? v.day : "", reason: v.reason, tell: v.tell, say: v.say, sent: s.sent.length }).catch(() => ({ ok: false, message: "It was not saved. Check your connection and save it again." }))
    if (!r.ok) return setSaid(r.message)
    router.push(`/staff/projects/${s.id}?done=1&note=${encodeURIComponent(r.message)}`)
  })
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) send() }} data-testid="step-fix">
      <fieldset className="space-y-2"><legend className="text-sm font-mono text-white/80 mb-1">What to change</legend>
        {s.options.map((x) => <label key={x.key} className={`flex gap-3 rounded-lg border p-3 min-h-11 cursor-pointer ${v.key === x.key ? "border-red-500 bg-red-600/10" : "border-white/15"}`}>
          <input type="radio" name="do" value={x.key} checked={v.key === x.key} onChange={() => set({ ...v, key: x.key, day: "" })} className="mt-1 accent-red-600" />
          <span className="text-sm font-sans text-white">{x.label}{x.day && <span className="block text-white/70">Now {longDate(x.day)}</span>}{x.note && <span className="block text-white/70">{x.note}</span>}</span></label>)}
      </fieldset>
      {o?.max && <label className={LABEL}>The real day<input type="date" name="day" min={o.min} max={o.max} value={v.day} onChange={(e) => set({ ...v, day: e.target.value })} className={INPUT} /></label>}
      <label className={LABEL}>Why (only staff read it, in the log)<textarea name="reason" rows={2} maxLength={300} value={v.reason} onChange={(e) => set({ ...v, reason: e.target.value })} className={`${INPUT} py-2`} /></label>
      <label className="flex items-center gap-3 min-h-11 text-sm font-mono text-white/80"><input type="checkbox" role="switch" className="switch" name="tell" checked={v.tell} onChange={(e) => set({ ...v, tell: e.target.checked })} />Tell the client</label>
      <p className="text-sm font-mono text-white/70">{v.tell ? TELL_ABOUT(o) : QUIET}{v.tell && !s.client.email_ok ? " Email to this client does not arrive: they see it in their account only." : ""}</p>
      {v.tell && !o?.tells && <label className={LABEL}>What the client reads<textarea name="say" rows={3} maxLength={500} value={v.say} onChange={(e) => set({ ...v, say: e.target.value })} className={`${INPUT} py-2`} /></label>}
      <div className="flex flex-wrap items-center gap-3"><button data-bm="primary" className={BTN} disabled={busy}>{busy ? "Saving" : "Save the change"}</button>
        {said && <p role="alert" className="text-sm font-mono text-red-200">{said}</p>}</div>
    </form>)
}
