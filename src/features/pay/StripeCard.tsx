'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { settlePayment } from '@/server/actions/pay'

// The payment provider's card form (Stripe's Payment Element, in Stripe's own frame: card numbers never reach this
// site). Loaded only on the pages that take a payment. After the card is confirmed the server reads the payment from
// Stripe again and records it.
interface StripeLike { elements(o: { clientSecret: string; appearance?: unknown }): { create(kind: 'payment'): { mount(el: HTMLElement): void } }; confirmPayment(o: { elements: unknown; redirect: 'if_required'; confirmParams: { return_url: string } }): Promise<{ error?: { message?: string } }> }
export function StripeCard({ publishableKey, clientSecret, link, total, returnPath, nonce }: { publishableKey: string; clientSecret: string; link: string; total: string; returnPath: string; nonce?: string }) {
  const router = useRouter()
  const box = useRef<HTMLDivElement>(null)
  const stripe = useRef<StripeLike | null>(null), elements = useRef<unknown>(null)
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  useEffect(() => {
    const s = document.createElement('script')
    s.src = 'https://js.stripe.com/v3'; s.async = true; if (nonce) s.nonce = nonce
    s.onload = () => {
      const make = (window as unknown as { Stripe?: (k: string) => StripeLike }).Stripe
      if (!make || !box.current) { setMsg('The card form did not load. Reload the page.'); return }
      stripe.current = make(publishableKey)
      const el = stripe.current.elements({ clientSecret, appearance: { theme: 'night', variables: { colorPrimary: '#dc2626', borderRadius: '8px' } } })
      elements.current = el; el.create('payment').mount(box.current); setReady(true)
    }
    s.onerror = () => setMsg('The card form did not load. Check your connection and reload the page.')
    document.head.appendChild(s)
    return () => { s.remove() }
  }, [publishableKey, clientSecret, nonce])
  async function pay() {
    if (!stripe.current || !elements.current) return
    setBusy(true); setMsg('')
    const r = await stripe.current.confirmPayment({ elements: elements.current, redirect: 'if_required', confirmParams: { return_url: `${location.origin}${returnPath}${returnPath.includes('?') ? '&' : '?'}back=1` } })
    if (r.error) { setBusy(false); setMsg(r.error.message ?? 'The card was not accepted. Try another card.'); return }
    const done = await settlePayment(link)
    setBusy(false)
    if (done.ok) router.refresh(); else setMsg(done.message || 'The payment could not be confirmed.')
  }
  return (
    <div className="space-y-3" translate="no">
      <div ref={box} data-testid="card-frame" />
      <p role="alert" className="text-sm font-mono text-red-300" hidden={!msg}>{msg}</p>
      <button type="button" className="inline-flex items-center justify-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold disabled:opacity-60" disabled={!ready || busy} onClick={() => void pay()}>{busy ? 'Paying' : `Pay ${total}`}</button>
    </div>
  )
}
