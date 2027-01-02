"use client"

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react"
import { campaignDraft, type DraftState } from "@/server/actions/marketing"
import { BTN, BTN_QUIET, INPUT } from "@/features/portal/look"
import { HOURS, KINDS, type Campaign } from "./model"

const LABEL = "block text-sm font-sans font-semibold text-white mb-1"
const HELP = "mt-1 text-xs font-sans text-white/60"
const AREA = "px-3 py-2 rounded-md bg-white/5 border border-white/15 text-white text-sm font-sans w-full"
const OPT = "bg-gray-900"

/** One draft: every button saves what is typed first, and a refusal keeps it on the screen. */
export function Editor({ draft, people, day, preview }: { draft: Campaign | null; people: string; day: string; preview?: ReactNode }) {
  const [s, run, busy] = useActionState<DraftState, FormData>(campaignDraft, {})
  const send = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const d = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); startTransition(() => run(d)) }
  return (
    <form action={run} onSubmit={send} className="grid lg:grid-cols-2 gap-x-6 gap-y-5">
      <input type="hidden" name="id" value={s.id ?? draft?.id ?? ""} />
      <div className="space-y-4 min-w-0">
        <div><label htmlFor="kind" className={LABEL}>What is it?</label>
          <select id="kind" name="kind" defaultValue={draft?.kind ?? "newsletter"} className={INPUT}>{KINDS.map(([v, l]) => <option key={v} value={v} className={OPT}>{l}</option>)}</select></div>
        <div><label htmlFor="subject" className={LABEL}>Subject</label><input id="subject" name="subject" required minLength={3} maxLength={100} defaultValue={draft?.subject} className={INPUT} /></div>
        <div><label htmlFor="body" className={LABEL}>Message</label><textarea id="body" name="body" required minLength={20} maxLength={5000} rows={10} defaultValue={draft?.body} aria-describedby="body-help" className={AREA} />
          <p id="body-help" className={HELP}>An empty line starts a new paragraph. A line that starts with * is a list line. We add Hi and the first name.</p></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label htmlFor="button_label" className={LABEL}>Words on the button</label><input id="button_label" name="button_label" maxLength={40} defaultValue={draft?.button_label ?? ""} placeholder="Read the guide" className={INPUT} /></div>
          <div><label htmlFor="button_path" className={LABEL}>Page it opens</label><input id="button_path" name="button_path" maxLength={330} defaultValue={draft?.button_path ?? ""} placeholder="/playbooks" aria-describedby="path-help" autoCapitalize="none" className={INPUT} /></div>
        </div>
        <p id="path-help" className={HELP}>A public page of our own site. Leave both empty for no button.</p>
        <div className="flex flex-wrap gap-2">
          <button name="intent" value="save" data-bm={draft ? "ghost" : "primary"} disabled={busy} className={draft ? BTN_QUIET : BTN}>{busy ? "Working" : "Save and preview"}</button>
          {draft && <button name="intent" value="test" data-bm="ghost" disabled={busy} className={BTN_QUIET}>Send a test to me</button>}
          {draft && <button name="intent" value="remove" formNoValidate data-bm="ghost" disabled={busy} className={BTN_QUIET}>Remove the draft</button>}
        </div>
        {s.message && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{s.message}</p>}
      </div>
      <div className="space-y-4 min-w-0">
        {preview ?? <p className="rounded-lg border border-dashed border-white/15 p-6 text-sm font-sans text-white/70">Save it and the email shows here as people will see it.</p>}
        {draft && <fieldset className="rounded-lg border border-white/10 p-4 space-y-3"><legend className="px-1 text-sm font-sans font-semibold text-white">Send it</legend>
          <p className="text-sm font-sans text-white/80">{people}</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label htmlFor="day" className={LABEL}>Day</label><input id="day" name="day" type="date" min={day} className={INPUT} /></div>
            <div><label htmlFor="hour" className={LABEL}>Hour in Toronto</label><select id="hour" name="hour" defaultValue="10" className={INPUT}>{HOURS.map(([v, l]) => <option key={v} value={v} className={OPT}>{l}</option>)}</select></div>
          </div>
          <button name="intent" value="schedule" data-bm="primary" disabled={busy} className={BTN}>{busy ? "Working" : "Schedule"}</button>
          <p className={HELP}>Nothing leaves before that hour, and you can stop it until the last person has it.</p></fieldset>}
      </div>
    </form>)
}
