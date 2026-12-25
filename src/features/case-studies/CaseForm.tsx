'use client'

import { useActionState, useState } from 'react'
import { saveCase, type FormState } from '@/server/actions/case-studies'

const INPUT = 'min-h-10 px-3 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full'
const BTN = 'inline-flex items-center justify-center min-h-10 px-4 rounded-md text-sm font-sans font-semibold disabled:opacity-60 text-white'
const label = 'block space-y-1 text-sm font-mono text-white/70'
export interface CaseFigure { id: string; label: string; text: string; week: string }

/** The case study's text and its figures from the published reports. What was typed stays when a save is refused. */
export function CaseForm({ id, start, figures, picked }: { id: string; start: { title: string; challenge: string; work: string; quote: string; quote_by: string }; figures: CaseFigure[]; picked: string[] }) {
  const [s, run, pending] = useActionState(saveCase, { ok: true, message: '' } as FormState)
  const [v, setV] = useState(start), [on, setOn] = useState(picked)
  const bind = (k: keyof typeof start) => ({ name: k, value: v[k], onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }) })
  return (
    <form action={run} className="space-y-4" data-testid="case-form">
      <input type="hidden" name="id" value={id} />
      <label className={label}><span>Title (10 to 60 characters)</span><input {...bind('title')} maxLength={60} className={INPUT} /></label>
      <label className={label}><span>The challenge</span><textarea {...bind('challenge')} rows={4} maxLength={3000} className={`${INPUT} py-2`} /></label>
      <label className={label}><span>What we did</span><textarea {...bind('work')} rows={6} maxLength={6000} className={`${INPUT} py-2`} /></label>
      <fieldset className="space-y-2"><legend className="text-sm font-sans font-semibold text-white">Results, from the published reports</legend>
        {figures.length ? figures.map((f) => <label key={f.id} className="flex items-start gap-3 min-h-10 text-sm font-mono text-white/80"><input type="checkbox" name="figure" value={f.id} checked={on.includes(f.id)} onChange={(e) => setOn(e.target.checked ? [...on, f.id] : on.filter((x) => x !== f.id))} className="mt-1 h-4 w-4" /><span>{f.label}: {f.text} <span className="text-white/50">({f.week})</span></span></label>)
          : <p className="text-sm font-mono text-amber-300">This project has no published results report, so there is no figure to use. Publish one first.</p>}
      </fieldset>
      <label className={label}><span>Quote (only words the client gave you; they can change it)</span><textarea {...bind('quote')} rows={2} maxLength={600} className={`${INPUT} py-2`} /></label>
      <label className={label}><span>Who said it</span><input {...bind('quote_by')} maxLength={120} className={INPUT} /></label>
      {!s.ok && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{s.message}</p>}
      <div className="flex flex-wrap gap-2"><button data-bm="primary" name="then" value="send" disabled={pending} className={`${BTN} bg-red-600 hover:bg-red-700`}>Save and send to the client</button><button data-bm="ghost" name="then" value="save" disabled={pending} className={`${BTN} border border-white/20 hover:bg-white/5`}>Save draft</button></div>
    </form>)
}
