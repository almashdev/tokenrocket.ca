'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import type { GameThemeValue } from '@almash/kit/games/theme'
import './game.css'

// The cookie jar prize game (almash REQ-111, the kit's jar). It is OFF until an Admin writes a prize in Settings: the
// server answers "off" and nothing shows. The prize is the written one for every player; the jar is for show.
const Stage = dynamic(() => import('./GameStage'), { ssr: false })
const THEME: GameThemeValue = {
  p: 'trg', primary: 'trg-btn', ghost: 'trg-btn', mark: 'TR',
  pack: { brand: 'TokenRocket', sub: 'Prize', art: ['Prize', 'Prize', 'Prize', 'Prize', 'Prize', 'Prize', 'Prize', 'Prize'] },
  wheel: { slices: ['#1a1a1a', '#dc2626', '#f5f5f5'], text: ['#f5f5f5', '#fff', '#111'], ring: '#dc2626', hub: '#f5f5f5' },
  plinko: { board: '#1a1a1a', slot: '#262626', mid: '#dc2626', hitText: '#dc2626', disc: '#f5f5f5' },
  words: { prize: 'prize', off: 'off' }
}
const COLOURS = ['#dc2626', '#f5f5f5', '#f59e0b', '#7f1d1d']
const SEEN = 'tr_jar_seen'
// never over a page where somebody decides, pays or writes to us, never while a form is being filled in, and never over an open chat or search
const KEEP_OFF = /^\/(proposal|pay|approve|review|my-request|contact|unsubscribe|p|sign)(\/|$)/
const writing = () => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('main input:not([type=hidden]):not([type=checkbox]):not([type=radio]), main textarea')].some((e) => e === document.activeElement || e.value.trim() !== '')
const mayOpen = () => !KEEP_OFF.test(window.location.pathname) && !writing() && !document.querySelector('.akch-panel, dialog[open]')
type Play = { token: string; prize: string; valid_days: number }

async function call(body: Record<string, unknown>) {
  const r = await fetch('/api/game', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return (await r.json().catch(() => ({ ok: false, message: 'Something went wrong. Try again.' }))) as { ok: boolean; message?: string; token?: string; prize?: string; valid_days?: number; code?: string }
}

export function JarGame() {
  const path = usePathname()
  const [play, setPlay] = useState<Play | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const close = () => { try { window.localStorage.setItem(SEEN, '1') } catch { /* private mode */ } setPlay(null) }

  useEffect(() => {
    let off = false
    const t = window.setInterval(async () => {
      if (!mayOpen()) return
      try {
        if (window.localStorage.getItem(SEEN)) { window.clearInterval(t); return }
        // the visitor id is kept only after OK on the cookie bar: until then, look again
        const visitor = window.localStorage.getItem('tr_vid')
        if (!visitor) return
        window.clearInterval(t)
        const r = await call({ action: 'start', visitor })
        if (!off && r.ok && r.token && r.prize && mayOpen()) setPlay({ token: r.token, prize: r.prize, valid_days: r.valid_days ?? 30 })
      } catch { /* the game is optional */ }
    }, 12000)
    return () => { off = true; window.clearInterval(t) }
  }, [])

  useEffect(() => {
    if (!play) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [play])

  if (!play || KEEP_OFF.test(path)) return null
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || ['reduced', 'off'].includes(document.documentElement.dataset.motion ?? '')
  const word = { key: 'prize', short: play.prize, label: play.prize }

  async function claim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (f.get('website')) return
    setBusy(true); setMsg('')
    const r = await call({ action: 'claim', token: play!.token, name: f.get('name'), email: f.get('email'), consent_marketing: f.get('consent') === 'on', path: window.location.pathname, website: f.get('website') })
    setBusy(false)
    if (r.ok && r.code) { setCode(r.code); try { window.localStorage.setItem(SEEN, '1') } catch { /* private mode */ } } else setMsg(r.message ?? 'Something went wrong. Try again.')
  }

  return (
    <div className="trg-pop" role="dialog" aria-modal="true" aria-label="Guess the cookies">
      <div className="trg-card">
        <button type="button" className="trg-x" onClick={close} aria-label="Close">×</button>
        {!revealed && <>
          <h2>Guess the cookies in the jar</h2>
          <Stage kind="jar" theme={THEME} colours={COLOURS} prize={word} prizes={[word]} reduced={reduced} onReveal={() => setRevealed(true)} />
        </>}
        {revealed && !code && <form onSubmit={claim} className="trg-card" style={{ padding: 0, border: 0 }}>
          <h2>You won: {play.prize}</h2>
          <p>Leave your name and email and we send your code. It stays valid for {play.valid_days} days.</p>
          <label>Name<input type="text" name="name" autoComplete="name" required maxLength={120} /></label>
          <label>Email<input type="email" name="email" autoComplete="email" required /></label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="trg-hp" />
          <label className="trg-check"><input type="checkbox" name="consent" /> Send me TokenRocket news by email. Optional.</label>
          {msg && <p role="alert">{msg}</p>}
          <button className="trg-btn" type="submit" disabled={busy}>{busy ? 'Saving' : 'Get my code'}</button>
        </form>}
        {code && <>
          <h2>Your code</h2>
          <p className="trg-code" data-testid="jar-code">{code}</p>
          <p>{play.prize}. Quote this code in your enquiry. Valid for {play.valid_days} days.</p>
          <button type="button" className="trg-btn" onClick={close}>Done</button>
        </>}
      </div>
    </div>
  )
}
