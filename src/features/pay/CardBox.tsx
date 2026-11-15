import { headers } from 'next/headers'
import { payLinkFacts } from '@almash/kit/payments'
import { payDb, paymentsOrNull, publishableKey } from '@/integrations/payments'
import { StripeCard } from './StripeCard'
import { TestCard } from './TestCard'

/** The card step for one pay link: the provider's frame, the test cards in test mode, or a plain note when cards are off. */
export async function CardBox({ link, total, returnPath }: { link: string; total: string; returnPath: string }) {
  const f = await payLinkFacts(payDb, link)
  const setup = paymentsOrNull()
  if (!f || f.status !== 'open') return <p role="status" className="text-sm font-mono text-white/70">This payment link is no longer open. Start again from your invoice.</p>
  const intent = setup && setup.mode !== 'fake' && f.intent_id ? await setup.adapter.retrieveIntent(f.intent_id).catch(() => null) : null
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <div className="space-y-3">
      {setup?.mode === 'fake' ? <TestCard link={link} total={total} />
        : publishableKey() && intent?.clientSecret ? <StripeCard publishableKey={publishableKey()} clientSecret={intent.clientSecret} link={link} total={total} returnPath={returnPath} nonce={nonce} />
        : <p role="alert" className="text-sm font-mono text-red-300">Card payments are not switched on yet. Reply to your email from us and we send you bank transfer details.</p>}
      <p className="text-xs font-mono text-white/60">Your card details go straight to our payment provider. TokenRocket never sees or stores the card number.</p>
    </div>
  )
}
