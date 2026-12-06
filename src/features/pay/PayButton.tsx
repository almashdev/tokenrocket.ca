'use client'

import { useActionState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { payDeposit, payInvoice, type PayState } from '@/server/actions/pay'

/** Opens the crypto payment page for one invoice (a fresh pay link is made on the server). */
export function PayButton({ invoiceId, token, label }: { invoiceId: string; token?: string; label: string }) {
  const router = useRouter()
  const [s, run, pending] = useActionState(token ? payDeposit : payInvoice, { ok: true, message: '' } as PayState)
  useEffect(() => { if (s.go) router.push(s.go) }, [s.go, router])
  return (
    <form action={run} className="space-y-2">
      <input type="hidden" name="invoice_id" value={invoiceId} />
      {token && <input type="hidden" name="token" value={token} />}
      <button data-bm="primary" type="submit" disabled={pending} className="inline-flex items-center justify-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold disabled:opacity-60">{pending ? 'Opening the payment page' : label}</button>
      {!s.ok && <p role="alert" className="text-sm font-mono text-red-300">{s.message}</p>}
    </form>
  )
}
