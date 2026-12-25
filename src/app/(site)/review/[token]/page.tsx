import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage } from "@/features/site/inner-shell"
import { rpc } from "@/lib/db/repo"
import { isLinkToken, linkTokenHash } from "@/lib/link-token"
import { submitReview } from "@/server/actions/review"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Your review | TokenRocket", robots: { index: false, follow: false } }

// The client's review: an emailed link, one rating from 1 to 5, a few words and a choice to show their first name, their company, both or neither. Nothing here is indexed.
export default async function ReviewPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string; done?: string }> }) {
  const [{ token }, q] = await Promise.all([params, searchParams])
  const v = isLinkToken(token) ? await rpc<{ ok: boolean; done?: boolean; project?: string }>("review_view", { p_token_sha256: await linkTokenHash(token) }) : { ok: false }
  if (!v.ok) return (
    <InnerPage title="This review link does not work" crumbs={[["Home", "/"], ["Review"]]}>
      <p className="text-white/70 font-mono">The link may be incomplete. Open it again from the email, or <Link href="/account/sign-in" className="underline text-red-500">sign in to your account</Link> and write to the team on your project page.</p>
    </InnerPage>)
  if (v.done || q.done) return (
    <InnerPage title="Thank you" crumbs={[["Home", "/"], ["Review"]]}>
      <p className="text-white/70 font-mono">Your review of {v.project} is with us. We read every one.</p>
    </InnerPage>)
  return (
    <InnerPage title={`How did ${v.project} go?`} crumbs={[["Home", "/"], ["Review"]]}>
      {q.error && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>}
      <form action={submitReview} className="space-y-5 max-w-xl">
        <input type="hidden" name="t" value={token} />
        <fieldset className="space-y-2"><legend className="text-white font-sans font-semibold">Your rating</legend>
          <div className="flex gap-2 flex-wrap">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="flex items-center gap-2 min-h-11 px-4 rounded-md border border-white/20 text-white font-mono has-[:checked]:bg-red-600 has-[:checked]:border-red-600"><input type="radio" name="rating" value={n} required className="sr-only" />{n}{n === 1 ? " (poor)" : n === 5 ? " (excellent)" : ""}</label>)}</div>
        </fieldset>
        <label className="block space-y-2"><span className="text-white font-sans font-semibold">A few words (optional)</span>
          <textarea name="body" rows={5} maxLength={2000} className="w-full rounded-md bg-white/5 border border-white/15 px-3 py-2 text-white font-mono text-sm" /></label>
        <label className="flex items-center gap-3 min-h-11 text-white/80 font-mono text-sm"><input type="checkbox" role="switch" className="switch" name="show_name" />You may show my first name with my review</label>
        <label className="flex items-center gap-3 min-h-11 text-white/80 font-mono text-sm"><input type="checkbox" role="switch" className="switch" name="show_company" />You may show my company name with my review</label>
        <button data-bm="primary" className="min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Send my review</button>
        <p className="text-white/50 font-mono text-xs">We read every review. We publish only ones you wrote, and only after we check them.</p>
      </form>
    </InnerPage>)
}
