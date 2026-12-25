import type { Metadata } from "next"
import Link from "next/link"
import { cache } from "react"
import { notFound } from "next/navigation"
import { article } from "@almash/kit/seo"
import { figureText, sourceText } from "@/features/account/reports"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { caseSummary } from "@/lib/pages"
import { longDate } from "@/lib/money"
import { meta, pageGraph, SITE } from "@/lib/site-seo"
import { publicCase } from "@/server/case-studies"

type Props = { params: Promise<{ slug: string }> }
const read = cache(publicCase)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await read((await params).slug)
  if (!c) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: c.title, description: caseSummary(c.challenge), path: `/case-studies/${c.slug}`, type: "article", published: c.published_at, modified: c.updated_at })
}

export default async function CaseStudy({ params }: Props) {
  const c = await read((await params).slug)
  if (!c) notFound()
  const path = `/case-studies/${c.slug}`, h2 = "text-2xl font-sans font-bold text-white", p = "text-white/80 font-mono leading-relaxed whitespace-pre-line"
  const node = { ...article(SITE, { headline: c.title, path, description: caseSummary(c.challenge), image: `/og?title=${encodeURIComponent(c.title)}`, published: c.published_at, modified: c.updated_at, author: "TokenRocket" }), author: { "@id": `${SITE.origin}/#organization` } }
  return (
    <InnerPage title={c.title} kicker="Case study" crumbs={[["Home", "/"], ["Case studies", "/case-studies"], [c.title]]}>
      <JsonLd json={pageGraph({ path, trail: [["Home", "/"], ["Case studies", "/case-studies"], [c.title]], nodes: [node] })} />
      <p className="font-mono text-sm text-white/60">{c.name ?? "A TokenRocket client who asked to stay anonymous"}. Published {longDate(c.published_at)}.</p>
      <section aria-labelledby="results" className="space-y-4"><h2 id="results" className={h2}>Results</h2>
        <dl className="grid gap-4 sm:grid-cols-2">{c.results.map((f, i) => <div key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-5"><dt className="font-mono text-sm text-white/60">{f.label}</dt>
          <dd><span className="block text-3xl font-sans font-extrabold text-red-500">{figureText(f)}</span><span className="block pt-2 font-mono text-xs text-white/60">Week of {longDate(f.week_start)}. Source: {f.source_url ? <a href={f.source_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">{sourceText({ ...f, id: "" })}</a> : f.source_note ?? "our report to the client, kept private at their request"}</span></dd></div>)}</dl></section>
      <section aria-labelledby="challenge" className="space-y-3"><h2 id="challenge" className={h2}>The challenge</h2><p className={p}>{c.challenge}</p></section>
      <section aria-labelledby="work" className="space-y-3"><h2 id="work" className={h2}>What we did</h2><p className={p}>{c.work}</p></section>
      {c.quote && <figure className="border-l-2 border-red-600 pl-5 space-y-2"><blockquote className="text-lg text-white font-sans">{c.quote}</blockquote><figcaption className="font-mono text-sm text-white/60">{c.quote_by ?? c.name ?? "The client"}</figcaption></figure>}
      <p className="font-mono text-xs text-white/60">The client approved this text. Results differ from project to project, and nothing here is about a token&apos;s price or value.</p>
      <p><Link href="/contact" className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Start a project</Link></p>
    </InnerPage>)
}
