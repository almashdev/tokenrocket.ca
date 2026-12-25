'use client'

import { useActionState, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { chooseCoin, payHelp, payTest, type PayState } from '@/server/actions/pay'
import { HELP } from './words'

const BTN = 'inline-flex items-center justify-center min-h-11 px-4 rounded-md border text-sm font-sans font-semibold disabled:opacity-60'
interface Coin { code: string; label: string }

/** The coins offered, one button each. Picking one holds an exact amount for the window. `renew`: the coin they had, first and in one press. */
export function CoinPicker({ link, coins, current, again, renew }: { link: string; coins: Coin[]; current?: string | null; again?: boolean; renew?: Coin | null }) {
  const [s, run, pending] = useActionState(chooseCoin, { ok: true, message: '' } as PayState)
  return (
    <form action={run} className="space-y-3" data-testid="coin-picker">
      <input type="hidden" name="link" value={link} />
      {renew && <button data-bm="primary" type="submit" name="asset" value={renew.code} disabled={pending} className="inline-flex w-full sm:w-auto items-center justify-center min-h-11 px-6 py-2 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold disabled:opacity-60">{renew.label}</button>}
      <div className="grid gap-2 sm:grid-cols-2">
        {coins.filter((c) => c.code !== renew?.code).map((c) => <button key={c.code} type="submit" name="asset" value={c.code} disabled={pending}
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

/** The time left on a held amount, counted in the browser (the server's text shows the clock time). At zero the page reads itself again. */
export function TimeLeft({ until }: { until: string }) {
  const router = useRouter(), end = Date.parse(until)
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => { const n = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(n); return n }
    if (!tick()) return
    const t = setInterval(() => { if (!tick()) { clearInterval(t); router.refresh() } }, 1000)
    return () => clearInterval(t)
  }, [end, router])
  return left === null ? null : <span role="timer" aria-live="off" data-testid="time-left" className={`tabular-nums ${left < 300 ? 'text-amber-300' : 'text-white'}`}> ({Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left)</span>
}

/** The QR code: with the amount for wallets that read payment links, or the address alone for the ones that do not. */
export function QrPick({ pay, address, alt }: { pay: string | null; address: string; alt: string }) {
  const [plain, setPlain] = useState(!pay)
  return (
    <div className="space-y-2 w-56 max-w-full mx-auto sm:mx-0">
      <div role="img" data-testid="qr" aria-label={plain ? `${alt}: the address only` : `${alt}: the address and the exact amount`} className="rounded-lg bg-white p-2" dangerouslySetInnerHTML={{ __html: plain ? address : pay! }} />
      {pay && <button type="button" onClick={() => setPlain(!plain)} className={`${BTN} border-white/20 text-white hover:bg-white/5 w-full`}>{plain ? 'Code with the amount' : 'Code with the address only'}</button>}
    </div>
  )
}

/** "I paid, but it does not show here": the transaction hash and a few words, straight to Finance. */
export function PayHelp({ link }: { link: string }) {
  const [s, run, pending] = useActionState(payHelp, { ok: true, message: '' } as PayState)
  const input = 'w-full rounded-md bg-white/5 border border-white/15 px-3 py-2 min-h-11 text-white font-mono text-sm'
  return (
    <details className="rounded-xl border border-white/10 bg-white/[0.03] p-5" data-testid="pay-help">
      <summary className="cursor-pointer min-h-11 flex items-center font-sans font-semibold text-white">{HELP.title}</summary>
      {s.ok && s.message ? <p role="status" className="font-mono text-sm text-emerald-200">{s.message}</p> : <form action={run} className="space-y-3 pt-2">
        <input type="hidden" name="link" value={link} />
        <p className="font-mono text-sm text-white/80">{HELP.lead}</p>
        <label className="block space-y-1 font-mono text-sm text-white/80"><span>{HELP.tx}</span><input name="tx_hash" maxLength={120} autoComplete="off" spellCheck={false} className={input} /></label>
        <label className="block space-y-1 font-mono text-sm text-white/80"><span>{HELP.note}</span><textarea name="note" rows={3} maxLength={1000} className={input} /></label>
        <button data-bm="ghost" type="submit" disabled={pending} className={`${BTN} border-white/20 text-white hover:bg-white/5`}>{pending ? 'Sending' : HELP.send}</button>
        {!s.ok && <p role="alert" className="text-sm font-mono text-red-300">{s.message}</p>}
      </form>}
    </details>
  )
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
      <button type="submit" name="step" value="short" disabled={pending} className={`${BTN} border-white/20 text-white`}>Send half (test)</button>
      <button type="submit" name="step" value="over" disabled={pending} className={`${BTN} border-white/20 text-white`}>Send double (test)</button>
    </form>
  )
}
