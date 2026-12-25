'use client'

import { useActionState, useState } from 'react'
import { BTN, INPUT } from '@/features/portal/look'
import { saveMyPage } from '@/server/actions/my-page'

const label = 'block space-y-1 text-sm font-mono text-white/70'
export interface PageText { handle: string; name: string; headline: string; bio: string }

/** The text of a person's own page and the services on it. What was typed stays when a save is refused. */
export function PageForm({ start, services, picked, limit, live }: { start: PageText; services: Array<{ slug: string; title: string }>; picked: string[]; limit: number | null; live: boolean }) {
  const [s, run, pending] = useActionState(saveMyPage, { ok: true, message: '' })
  const [v, setV] = useState(start), [on, setOn] = useState(picked)
  const bind = (k: keyof PageText) => ({ name: k, value: v[k], onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }) })
  return (
    <form action={run} className="space-y-4" data-testid="page-form">
      <label className={label}><span>Name</span><input {...bind('name')} required maxLength={60} autoComplete="name" className={INPUT} /></label>
      <label className={label}><span>Address: tokenrocket.ca/p/{v.handle || '...'}</span><input {...bind('handle')} required maxLength={30} autoCapitalize="none" spellCheck={false} readOnly={live} className={`${INPUT} read-only:opacity-70`} /></label>
      {live && <p className="text-xs font-mono text-white/60">To change the address, take the page off the site first: people use the old one.</p>}
      <label className={label}><span>Headline (one line, up to 100 characters)</span><input {...bind('headline')} maxLength={100} className={INPUT} /></label>
      <label className={label}><span>About you (up to 800 characters)</span><textarea {...bind('bio')} rows={5} maxLength={800} className={`${INPUT} py-2`} /></label>
      <fieldset className="space-y-1"><legend className="text-sm font-sans font-semibold text-white">Services you work on{limit !== null && limit < services.length ? ` (up to ${limit})` : ''}</legend>
        {services.map((x) => <label key={x.slug} className="flex items-center gap-3 min-h-11 sm:min-h-9 text-sm font-mono text-white/80"><input type="checkbox" name="item" value={x.slug} checked={on.includes(x.slug)} onChange={(e) => setOn(e.target.checked ? [...on, x.slug] : on.filter((i) => i !== x.slug))} className="size-5 shrink-0 accent-red-600" />{x.title}</label>)}
      </fieldset>
      {!s.ok && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{s.message}</p>}
      <button data-bm="primary" disabled={pending} className={BTN}>{pending ? 'Saving...' : 'Save my page'}</button>
    </form>)
}
