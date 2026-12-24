"use client"

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { emailRulesSave, settingsSave, type SaveState } from "@/server/actions/settings"
import { emailName, type Field } from "./settings-model"
import { BTN, INPUT } from "./look"

const LABEL = "text-sm font-sans font-semibold text-white"
const HELP = "text-xs font-mono text-white/60"
const AREA = "px-3 py-2 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full"

/** One form, one save. What was typed stays on a refusal; the bar says how many changes wait. */
function SaveForm({ action, children }: { action: (s: SaveState, f: FormData) => Promise<SaveState>; children: (s: SaveState) => ReactNode }) {
  const [state, run, busy] = useActionState(action, { saved: 0 })
  const [dirty, setDirty] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const count = () => {
    const f = form.current; if (!f) return
    const d = new FormData(f)
    setDirty([...d.keys()].filter((k) => k.startsWith("was.") && norm(d.get(k)) !== norm(valueOf(f, d, k.slice(4)))).length)
  }
  // a save changes what "was" means, so count again once the page has the new values
  useEffect(count, [state])
  // a refusal goes to the first line that has to change
  useEffect(() => { if (!state.errors) return; const at = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]'); at?.focus({ preventScroll: true }); at?.scrollIntoView({ block: "center" }) }, [state])
  const send = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => run(d)) }
  return (
    <form ref={form} action={run} onSubmit={send} onInput={count} className="space-y-5">
      {children(state)}
      <div className="sticky bottom-[calc(3.6rem+env(safe-area-inset-bottom))] lg:bottom-0 -mx-4 sm:-mx-5 px-4 sm:px-5 py-3 flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#080a11]">
        <button data-bm="primary" className={BTN} disabled={busy}>{busy ? "Saving" : "Save changes"}</button>
        <p role="status" className={`text-sm font-mono ${state.ok === false ? "text-red-300" : "text-white/70"}`}>{state.ok === false ? state.message : dirty ? `${dirty} ${dirty === 1 ? "change" : "changes"} not saved yet.` : state.message ?? "Nothing changed yet."}</p>
      </div>
    </form>)
}
const norm = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\r\n/g, "\n")
const valueOf = (f: HTMLFormElement, d: FormData, k: string) => { const el = f.elements.namedItem(k); return el instanceof HTMLInputElement && el.type === "checkbox" ? String(el.checked) : d.get(k) }

function SettingInput({ f, error }: { f: Field; error?: string }) {
  const by = [f.help ? `${f.key}-help` : "", error ? `${f.key}-error` : ""].filter(Boolean).join(" ") || undefined
  const shared = { id: f.key, name: f.key, defaultValue: f.shown, "aria-describedby": by, "aria-invalid": error ? true : undefined }
  if (f.kind === "switch") return <input type="checkbox" id={f.key} name={f.key} defaultChecked={f.shown === "true"} aria-describedby={by} className="size-6 accent-red-600" />
  if (f.kind === "choice") return <select {...shared} className={INPUT}>{f.choices!.map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select>
  if (["long", "lines", "options", "json"].includes(f.kind)) return <textarea {...shared} rows={Math.min(10, Math.max(3, f.shown.split("\n").length + 1))} className={AREA} />
  const num = ["number", "dollars", "percent"].includes(f.kind)
  return <div className="flex items-center gap-3"><input {...shared} inputMode={num ? "decimal" : undefined} className={`${INPUT} ${num ? "max-w-32" : ""}`} />{f.unit && <span className="text-sm font-mono text-white/70">{f.unit}</span>}</div>
}

export function SettingsForm({ fields }: { fields: Field[] }) {
  return (
    <SaveForm action={settingsSave}>{(s) => fields.map((f) => {
      const error = s.errors?.[f.key]
      return (
        <div key={f.key} id={`s-${f.key}`} className="scroll-mt-20 grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-x-6 gap-y-2 border-t border-white/10 first:border-t-0 pt-5 first:pt-0 target:bg-white/5">
          <div><label htmlFor={f.key} className={LABEL}>{f.label}</label>
            {f.help && <p id={`${f.key}-help`} className={HELP}>{f.help}</p>}
            {f.isPublic && <p className={HELP}>Shown on the site.</p>}</div>
          <div className="min-w-0"><input type="hidden" name={`was.${f.key}`} value={f.shown} /><SettingInput f={f} error={error} />
            {error && <p id={`${f.key}-error`} className="mt-1 text-sm font-mono text-red-300">{error}</p>}</div>
        </div>)
    })}</SaveForm>)
}

export interface EmailRule { template: string; label: string | null; default: string; mine: string | null; locked: boolean }
const MODES: Array<[string, string]> = [["now", "At once"], ["digest", "Once a day, together"], ["off", "Not at all"]]
export function EmailRules({ rows }: { rows: EmailRule[] }) {
  return (
    <SaveForm action={emailRulesSave}>{() => rows.map((r) => (
      <div key={r.template} className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-x-6 gap-y-2 border-t border-white/10 first:border-t-0 pt-5 first:pt-0">
        <label htmlFor={r.template} className={LABEL}>{emailName(r.template, r.label)}</label>
        {r.locked ? <p id={r.template} className="text-sm font-mono text-white/70">Always at once.</p>
          : <div><input type="hidden" name={`was.${r.template}`} value={r.mine ?? ""} /><select id={r.template} name={r.template} defaultValue={r.mine ?? ""} className={INPUT}>
            <option value="" className="bg-gray-900">The usual: {(MODES.find(([m]) => m === r.default)?.[1] ?? r.default).toLowerCase()}</option>
            {MODES.map(([m, l]) => <option key={m} value={m} className="bg-gray-900">{l}</option>)}</select></div>}
      </div>))}</SaveForm>)
}
