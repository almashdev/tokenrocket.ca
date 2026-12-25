import Link from "next/link"
import { figureText } from "@/features/account/reports"
import { longDate } from "@/lib/money"
import type { CaseCard, PublicReviews } from "@/lib/site-types"

// Real work on the public pages: published case studies and reviews. Each part shows only when there is something real to show.
export function CaseCards({ rows }: { rows: CaseCard[] }) {
  return <ul className="grid gap-4 sm:grid-cols-2">{rows.map((c) => (
    <li key={c.slug} className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
      <p className="font-mono text-xs text-white/60">{c.name ?? "A TokenRocket client"}</p>
      <h3 className="text-lg font-sans font-bold text-white"><Link href={`/case-studies/${c.slug}`} className="hover:text-red-500">{c.title}</Link></h3>
      {c.result && <p className="font-mono text-sm text-white"><span className="text-xl font-sans font-extrabold text-red-500">{figureText(c.result)}</span> {c.result.label}</p>}
      <p className="font-mono text-sm text-white/70 line-clamp-3">{c.challenge}</p>
    </li>))}</ul>
}
export const Stars = ({ n }: { n: number }) => <p className="text-red-500"><span className="sr-only">{n} out of 5</span><span aria-hidden="true">{"\u2605".repeat(n)}<span className="text-white/25">{"\u2605".repeat(5 - n)}</span></span></p>
export function ReviewCards({ rows }: { rows: PublicReviews["rows"] }) {
  return <ul className="grid gap-4 sm:grid-cols-2">{rows.map((r, i) => (
    <li key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-2"><Stars n={r.rating} />
      {r.body && <p className="font-mono text-sm text-white/80 whitespace-pre-line">{r.body}</p>}
      <p className="font-mono text-xs text-white/60">{r.name ?? "A TokenRocket client"}, {longDate(r.at)}</p></li>))}</ul>
}
/** The strip on the home page and the service pages. Nothing published: nothing drawn. */
export function Proof({ cases, reviews }: { cases: CaseCard[]; reviews: PublicReviews | null }) {
  if (!cases.length && !reviews) return null
  return (
    <section aria-labelledby="proof" data-testid="proof" className="space-y-6">
      <h2 id="proof" className="text-2xl font-sans font-bold text-white">From our clients&apos; projects</h2>
      {cases.length > 0 && <><CaseCards rows={cases.slice(0, 2)} /><p><Link href="/case-studies" className="underline text-red-500 font-mono text-sm">All case studies</Link></p></>}
      {reviews && <><ReviewCards rows={reviews.rows.slice(0, 2)} /><p><Link href="/reviews" className="underline text-red-500 font-mono text-sm">All {reviews.count} reviews</Link></p></>}
    </section>)
}
