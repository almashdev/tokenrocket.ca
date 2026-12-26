'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { acceptAndSign, type PayState } from '@/server/actions/pay'

/** Accept the proposal and sign the statement of work shown above, in one step (typed signature, no paper). */
export function AcceptSign({ token, version, signer, contentSha256, consentText, signOnly }: { token: string; version: number; signer: string; contentSha256: string; consentText: string; signOnly: boolean }) {
  const [s, run, pending] = useActionState(acceptAndSign, { ok: true, message: '' } as PayState)
  return (
    <form action={run} className="space-y-4" data-testid="accept-form">
      <input type="hidden" name="token" value={token} /><input type="hidden" name="version" value={version} /><input type="hidden" name="signer_name" value={signer} /><input type="hidden" name="content_sha256" value={contentSha256} />
      <div className="space-y-2">
        <label htmlFor="signed_name" className="block text-sm font-mono text-white/80">Type your full name to sign: <strong className="text-white">{signer}</strong></label>
        <input id="signed_name" name="signed_name" required autoComplete="name" className="min-h-11 w-full rounded-md bg-white/5 border border-white/15 px-3 text-white font-mono" />
      </div>
      <label className="flex gap-3 items-start text-sm font-mono text-white/80"><input type="checkbox" name="terms" required className="mt-1 h-4 w-4" />
        <span>I accept this proposal, the statement of work above and the <Link href="/terms" className="underline text-red-400">TokenRocket terms</Link>.</span></label>
      <label className="flex gap-3 items-start text-sm font-mono text-white/80"><input type="checkbox" name="consent" required className="mt-1 h-4 w-4" /><span>{consentText}</span></label>
      <button data-bm="primary" type="submit" disabled={pending} title={pending ? 'One moment: this is still working.' : undefined} className="inline-flex items-center justify-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold disabled:opacity-60">{pending ? 'Signing' : signOnly ? 'Sign the statement of work' : 'Accept and sign'}</button>
      {s.message && <p role={s.ok ? 'status' : 'alert'} className={`text-sm font-mono ${s.ok ? 'text-emerald-300' : 'text-red-300'}`}>{s.message}</p>}
    </form>
  )
}
