'use client'

import { useActionState, useState } from 'react'
import { caseAnswer, type FormState } from '@/server/actions/case-studies'
import { CASE } from './words'

const INPUT = 'min-h-11 w-full rounded-md bg-white/5 border border-white/15 px-3 py-2 text-white font-mono text-sm'
const BTN = 'inline-flex items-center justify-center min-h-11 px-6 rounded-md text-white font-sans font-semibold disabled:opacity-60'
const label = 'block space-y-2 font-mono text-sm text-white/80'
export interface CaseText { title: string; challenge: string; work: string; quote: string; quote_by: string; public_name: string }

/** The client reads, changes words, chooses a name or none, then approves or declines. */
export function ApproveForm({ token, sha256, start, named }: { token: string; sha256: string; start: CaseText; named: boolean }) {
  const [s, run, pending] = useActionState(caseAnswer, { ok: true, message: '' } as FormState)
  const [v, setV] = useState(start), [show, setShow] = useState(named)
  const bind = (k: keyof CaseText) => ({ name: k, value: v[k], onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }) })
  return (<>
    <form action={run} className="space-y-5" data-testid="approve-form">
      <input type="hidden" name="token" value={token} /><input type="hidden" name="sha256" value={sha256} /><input type="hidden" name="do" value="approve" />
      <label className={label}><span>Title</span><input {...bind('title')} required minLength={10} maxLength={60} className={INPUT} /></label>
      <label className={label}><span>The challenge</span><textarea {...bind('challenge')} required rows={5} maxLength={3000} className={INPUT} /></label>
      <label className={label}><span>What we did</span><textarea {...bind('work')} required rows={7} maxLength={6000} className={INPUT} /></label>
      <label className={label}><span>Your words (optional)</span><textarea {...bind('quote')} rows={3} maxLength={600} className={INPUT} /></label>
      <fieldset className="space-y-2"><legend className="font-sans font-semibold text-white">Your name</legend>
        {[['yes', CASE.named], ['no', 'Keep us anonymous']].map(([k, t]) => <label key={k} className="flex items-center gap-3 min-h-11 font-mono text-sm text-white/80"><input type="radio" name="show_name" value={k} checked={show === (k === 'yes')} onChange={() => setShow(k === 'yes')} className="h-4 w-4" />{t}</label>)}
        {show ? <div className="grid gap-3 sm:grid-cols-2"><label className={label}><span>Name to show</span><input {...bind('public_name')} required maxLength={120} className={INPUT} /></label><label className={label}><span>Who said the words above (optional)</span><input {...bind('quote_by')} maxLength={120} className={INPUT} /></label></div>
          : <p className="font-mono text-sm text-white/60">We check that your name, company and project are not in the text, and the links to your figures stay private.</p>}
      </fieldset>
      {!s.ok && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{s.message}</p>}
      <button data-bm="primary" disabled={pending} className={`${BTN} bg-red-600 hover:bg-red-700`}>{CASE.approve}</button>
    </form>
    <Answer token={token} what="decline" button={CASE.decline} note="Why not? (optional)" />
  </>)
}
/** Decline or withdraw, with an optional note. */
export function Answer({ token, what, button, note }: { token: string; what: 'decline' | 'withdraw'; button: string; note: string }) {
  const [s, run, pending] = useActionState(caseAnswer, { ok: true, message: '' } as FormState)
  return (
    <form action={run} className="space-y-3 border-t border-white/10 pt-5">
      <input type="hidden" name="token" value={token} /><input type="hidden" name="do" value={what} />
      <label className={label}><span>{note}</span><input name="note" maxLength={1000} className={INPUT} /></label>
      {!s.ok && <p role="alert" className="text-sm font-mono text-red-300">{s.message}</p>}
      <button data-bm="ghost" disabled={pending} className={`${BTN} border border-white/20 hover:bg-white/5`}>{button}</button>
    </form>)
}
