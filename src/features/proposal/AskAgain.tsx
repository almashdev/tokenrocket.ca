'use client'

import { useActionState } from 'react'
import { askAgain, type PayState } from '@/server/actions/pay'
import { ASK } from './words'

/** A closed proposal: one press asks for a fresh one. */
export function AskAgain({ token }: { token: string }) {
  const [s, run, pending] = useActionState(askAgain, { ok: true, message: '' } as PayState)
  return (
    <form action={run} className="space-y-2">
      <input type="hidden" name="token" value={token} />
      <button data-bm="primary" type="submit" disabled={pending} className="inline-flex items-center justify-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold disabled:opacity-60">{pending ? 'Sending' : ASK}</button>
      {!s.ok && <p role="alert" className="text-sm font-mono text-red-300">{s.message}</p>}
    </form>
  )
}
