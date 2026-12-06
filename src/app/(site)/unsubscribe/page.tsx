import type { Metadata } from "next"
import { InnerPage } from "@/features/site/inner-shell"
import { env } from "@/lib/env"
import { readUnsubscribe } from "@/server/unsubscribe-token"

export const metadata: Metadata = { title: "Unsubscribe | TokenRocket", robots: { index: false, follow: false } }
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ e?: string; t?: string; done?: string }> }) {
  const q = await searchParams
  const email = readUnsubscribe(q.e ?? null, q.t ?? null, env.unsubscribeSecret)
  return (
    <InnerPage title={q.done ? "You are unsubscribed" : "Unsubscribe from TokenRocket email"} crumbs={[["Home", "/"], ["Unsubscribe"]]}>
      {q.done ? <p className="text-white/70 font-mono">You will get no more marketing email from TokenRocket. Messages about an open enquiry still arrive.</p>
        : email ? (
          <form method="post" action={`/api/unsubscribe?e=${encodeURIComponent(q.e!)}&t=${encodeURIComponent(q.t!)}`} className="space-y-4">
            <p className="text-white/70 font-mono">Stop TokenRocket marketing email to this address. Messages about an open enquiry still arrive.</p>
            <button data-bm="primary" className="min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Unsubscribe</button>
          </form>)
        : <p className="text-white/70 font-mono">This unsubscribe link is not valid. Use the link at the bottom of the newest email we sent you.</p>}
    </InnerPage>)
}
