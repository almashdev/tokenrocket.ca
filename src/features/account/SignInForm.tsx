'use client'

import { AppleRelayNote } from '@almash/kit/forms/relay-note';
import { useActionState } from 'react'
import { requestLink, type ClientState } from '@/server/actions/client'

export function SignInForm({ next }: { next?: string }) {
  const [s, run, pending] = useActionState(requestLink, { ok: true, message: '' } as ClientState)
  return (
    <form action={run} className="space-y-3" data-testid="sign-in-form">
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="email" className="block text-sm font-mono text-white/80">Email address</label>
      <input id="email" name="email" type="email" required autoComplete="email" className="min-h-11 w-full rounded-md bg-white/5 border border-white/15 px-3 text-white font-mono text-sm" /><AppleRelayNote inputId="email" className="text-xs text-white/60 font-mono" />
      <button data-bm="primary" type="submit" disabled={pending} title={pending ? 'One moment: this is still working.' : undefined} className="inline-flex items-center justify-center min-h-11 px-5 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold disabled:opacity-60">{pending ? 'Sending' : 'Email me a sign-in link'}</button>
      {s.message && <p role={s.ok ? 'status' : 'alert'} className={`text-sm font-mono ${s.ok ? 'text-emerald-300' : 'text-red-300'}`}>{s.message}</p>}
    </form>
  )
}
