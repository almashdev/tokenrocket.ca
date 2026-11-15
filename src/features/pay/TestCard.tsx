'use client'

import { useActionState } from 'react'
import { payWithTestCard, type PayState } from '@/server/actions/pay'

/** Test mode only (the fake provider): plays the card frame with the payment provider's test cards. */
export function TestCard({ link, total }: { link: string; total: string }) {
  const [s, run, pending] = useActionState(payWithTestCard, { ok: true, message: '' } as PayState)
  return (
    <form action={run} className="space-y-3" data-testid="pay-form">
      <input type="hidden" name="link" value={link} />
      <label className="block text-sm font-mono text-white/70" htmlFor="test-card">Test card</label>
      <select id="test-card" name="card" defaultValue="4242424242424242" className="min-h-11 w-full rounded-md bg-white/5 border border-white/15 px-3 text-sm font-mono text-white">
        <option value="4242424242424242" className="bg-gray-900">Visa, approved</option><option value="4000000000000002" className="bg-gray-900">Declined</option><option value="4000000000009995" className="bg-gray-900">Not enough funds</option>
      </select>
      <p className="text-xs font-mono text-white/60">Test mode: no real card is charged.</p>
      <button type="submit" disabled={pending} className="inline-flex items-center justify-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold disabled:opacity-60">{pending ? 'Paying' : `Pay ${total}`}</button>
      {s.message && <p role={s.ok ? 'status' : 'alert'} className={`text-sm font-mono ${s.ok ? 'text-emerald-300' : 'text-red-300'}`}>{s.message}</p>}
    </form>
  )
}
