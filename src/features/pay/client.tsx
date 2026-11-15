'use client'

import { useActionState, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { chooseCoin, payTest, type PayState } from '@/server/actions/pay'

const BTN = 'inline-flex items-center justify-center min-h-11 px-4 rounded-md border text-sm font-sans font-semibold disabled:opacity-60'
interface Coin { code: string; label: string }

/** The coins offered, one button each. Picking one holds an exact amount for the window. */
export function CoinPicker({ link, coins, current, again }: { link: string; coins: Coin[]; current?: string | null; again?: boolean }) {
  const [s, run, pending] = useActionState(chooseCoin, { ok: true, message: '' } as PayState)
  return (
    <form action={run} className="space-y-3" data-testid="coin-picker">
      <input type="hidden" name="link" value={link} />
      <div className="grid gap-2 sm:grid-cols-2">
        {coins.map((c) => <button key={c.code} type="submit" name="asset" value={c.code} disabled={pending}
          className={`${BTN} ${c.code === current ? 'border-red-600 bg-red-600/10 text-white' : 'border-white/20 text-white hover:bg-white/5'}`}>{c.code === current && again ? `Fresh amount: ${c.label}` : c.label}</button>)}
      </div>
      {pending && <p role="status" className="text-sm font-mono text-white/70">Getting the amount</p>}
      {!s.ok && <p role="alert" className="text-sm font-mono text-red-300">{s.message}</p>}
    </form>
  )
}

/** A value to copy exactly (the amount, the address). */
export function Copy({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false)
  return <button type="button" onClick={() => { void navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 2000) }) }}
    className={`${BTN} border-white/20 text-white hover:bg-white/5 shrink-0`} aria-label={`Copy the ${label}`}>{done ? 'Copied' : 'Copy'}</button>
}

/** Reads the page again while a payment is on its way, so the status moves without a reload. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter()
  useEffect(() => { const t = setInterval(() => router.refresh(), seconds * 1000); return () => clearInterval(t) }, [router, seconds])
  return null
}

/** Local runs and CI only (the server refuses it otherwise): plays the client's wallet on a fake chain. */
export function TestWallet({ link }: { link: string }) {
  const [, run, pending] = useActionState(payTest, { ok: true, message: '' } as PayState)
  return (
    <form action={run} className="flex flex-wrap gap-2 border-t border-dashed border-white/20 pt-3" data-testid="test-wallet">
      <input type="hidden" name="link" value={link} />
      <span className="w-full text-xs font-mono text-white/50">Test mode: no real chain is read.</span>
      <button type="submit" name="step" value="send" disabled={pending} className={`${BTN} border-white/20 text-white`}>Send it (test)</button>
      <button type="submit" name="step" value="confirm" disabled={pending} className={`${BTN} border-white/20 text-white`}>Confirm it (test)</button>
    </form>
  )
}
