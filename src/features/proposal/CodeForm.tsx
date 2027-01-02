'use client'

import { useActionState } from 'react'
import { applyCode, type PayState } from '@/server/actions/pay'

/** A discount code, typed by the client before accepting. What is wrong with it is said beside the button, and what was typed stays. */
export function CodeForm({ token }: { token: string }) {
  const [s, run, pending] = useActionState(applyCode, { ok: true, message: '' } as PayState)
  return (
    <details open={!!s.message || undefined} className="font-mono text-sm">
      <summary className="cursor-pointer min-h-11 content-center text-white/80 underline">I have a discount code</summary>
      <form action={run} className="flex flex-wrap items-end gap-2 pt-2">
        <input type="hidden" name="token" value={token} />
        <label className="text-white/80">Your code<input name="code" required autoComplete="off" autoCapitalize="characters" maxLength={30} defaultValue={s.typed} key={s.typed} className="block min-h-11 w-56 rounded-md bg-white/5 border border-white/15 px-3 text-white" /></label>
        <button data-bm="ghost" type="submit" disabled={pending} className="inline-flex items-center justify-center min-h-11 px-4 rounded-md border border-white/20 text-white font-sans font-semibold disabled:opacity-60">{pending ? 'Checking' : 'Use the code'}</button>
        {s.message && <p role={s.ok ? 'status' : 'alert'} className={`w-full ${s.ok ? 'text-emerald-300' : 'text-red-300'}`}>{s.message}</p>}
      </form>
    </details>
  )
}
