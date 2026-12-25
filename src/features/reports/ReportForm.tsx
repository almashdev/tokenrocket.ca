'use client'

import { useActionState, useState } from 'react'
import { saveReport, type FormState } from '@/server/actions/case-studies'
import { MAX_FIGURES, type FigureRow } from './rows'

const INPUT = 'min-h-10 px-3 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full'
const BTN = 'inline-flex items-center justify-center min-h-10 px-4 rounded-md text-sm font-sans font-semibold disabled:opacity-60 text-white'
const label = 'block space-y-1 text-sm font-mono text-white/70'

/** One week's report: figures with their sources, the summary and what is next. What was typed stays when a save is refused. */
export function ReportForm({ project, id, week, weekMax, published, start, summary, next }: { project: string; id?: string; week: string; weekMax: string; published: boolean; start: FigureRow[]; summary: string; next: string }) {
  const [s, run, pending] = useActionState(saveReport, { ok: true, message: '' } as FormState)
  const [rows, setRows] = useState<FigureRow[]>(start.length ? start : [{ label: '', value: '', unit: '', source: '' }])
  const [v, setV] = useState({ week, summary, next, note: '' })
  const set = (i: number, k: keyof FigureRow, x: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: x } : r)))
  return (
    <form action={run} className="space-y-4" data-testid="report-form">
      <input type="hidden" name="project_id" value={project} />{id && <input type="hidden" name="id" value={id} />}
      {!id && <label className={`${label} max-w-xs`}><span>Any day of the week the figures are for</span><input type="date" name="week" required max={weekMax} value={v.week} onChange={(e) => setV({ ...v, week: e.target.value })} className={INPUT} /></label>}
      <fieldset className="space-y-3"><legend className="text-sm font-sans font-semibold text-white">Figures</legend>
        <p className="text-xs font-mono text-white/60">Each one needs its source: a link that starts with https://, or a short note such as &quot;Community dashboard export, Monday&quot;. The client sees it. Keep the name and unit the same each week, so the change and the line work.</p>
        {rows.map((r, i) => (
          <div key={i} className="grid gap-2 grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_2fr_auto] items-end rounded-lg border border-white/10 p-3">
            {r.id && <input type="hidden" name={`fig_id_${i}`} value={r.id} />}{r.carried && <input type="hidden" name={`fig_carried_${i}`} value="1" />}
            <label className={`${label} col-span-2 lg:col-span-1`}><span>Figure</span><input name={`fig_label_${i}`} maxLength={80} value={r.label} onChange={(e) => set(i, 'label', e.target.value)} placeholder="Community members" className={INPUT} /></label>
            <label className={label}><span>Number</span><input name={`fig_value_${i}`} inputMode="decimal" maxLength={30} value={r.value} onChange={(e) => set(i, 'value', e.target.value)} placeholder="1250" className={INPUT} /></label>
            <label className={label}><span>Unit</span><input name={`fig_unit_${i}`} maxLength={24} value={r.unit} onChange={(e) => set(i, 'unit', e.target.value)} placeholder="members" className={INPUT} /></label>
            <label className={`${label} col-span-2 lg:col-span-1`}><span>Where it comes from</span><input name={`fig_source_${i}`} maxLength={500} value={r.source} onChange={(e) => set(i, 'source', e.target.value)} placeholder="https:// or a short note" className={INPUT} /></label>
            <button type="button" data-bm="ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Remove figure ${i + 1}`} className={`${BTN} border border-white/20 hover:bg-white/5 col-span-2 lg:col-span-1`}>Remove</button>
          </div>))}
        {rows.length < MAX_FIGURES && <button type="button" data-bm="ghost" onClick={() => setRows([...rows, { label: '', value: '', unit: '', source: '' }])} className={`${BTN} border border-white/20 hover:bg-white/5`}>Add a figure</button>}
      </fieldset>
      <label className={label}><span>What happened this week</span><textarea name="summary" rows={4} maxLength={2000} value={v.summary} onChange={(e) => setV({ ...v, summary: e.target.value })} className={`${INPUT} py-2`} /></label>
      <label className={label}><span>What is next</span><textarea name="next_steps" rows={3} maxLength={2000} value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} className={`${INPUT} py-2`} /></label>
      {published && <label className={label}><span>What you corrected and why (the client sees this)</span><input name="note" required minLength={5} maxLength={500} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} className={INPUT} /></label>}
      {!s.ok && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{s.message}</p>}
      <div className="flex flex-wrap gap-2">
        {published ? <button data-bm="primary" disabled={pending} className={`${BTN} bg-red-600 hover:bg-red-700`}>Save the correction and tell the client</button> : <>
          <button data-bm="primary" name="then" value="publish" disabled={pending} className={`${BTN} bg-red-600 hover:bg-red-700`}>Publish to the client</button>
          <button data-bm="ghost" name="then" value="save" disabled={pending} className={`${BTN} border border-white/20 hover:bg-white/5`}>Save draft</button></>}
        {pending && <span role="status" className="self-center text-sm font-mono text-white/70">Saving</span>}
      </div>
    </form>)
}
