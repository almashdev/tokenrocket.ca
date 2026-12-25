import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { faq } from "@almash/kit/seo"
import { Proof } from "@/features/case-studies/Proof"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { CtaLink, PriceFrom, TrustFacts } from "@/features/site/ui"
import { CREATOR_RATES, costFaq, inText } from "@/features/site/costs"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { cases, publicReviews, setting, site } from "@/lib/site"
import { meta, pageGraph, serviceNode } from "@/lib/site-seo"
import { playbooksForService } from "@/features/playbooks"
import { PlaybookCard } from "@/features/playbooks/view"
import { seoSpokes } from "@/server/seo-pages"

type Props = { params: Promise<{ slug: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const v = (await site()).services.find((x) => x.slug === slug)
  if (!v) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  return meta({ title: v.seo_title, description: v.seo_description, path: `/services/${v.slug}` })
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params
  const s = await site()
  const v = s.services.find((x) => x.slug === slug)
  if (!v) notFound()
  const path = `/services/${v.slug}`
  const trail = [["Home", "/"], ["Services", "/services"], [v.title]] as const
  const others = s.services.filter((x) => x.slug !== v.slug)
  const costs = costFaq(s, v)
  const spokes = await seoSpokes(v.slug).catch(() => [])
  return (
    <InnerPage title={v.title} kicker="Service" crumbs={[["Home", "/"], ["Services", "/services"], [v.title]]}>
      <JsonLd json={pageGraph({ path, trail, nodes: [serviceNode({ name: v.title, path, description: v.seo_description }), faq([...costs, ...v.faq].map((f) => ({ question: f.q, answer: f.a })))] })} />
      <p className="text-lg text-red-500 font-mono">{v.summary}</p>
      <p className="text-white/70 font-mono leading-relaxed">{v.intro}</p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><CtaLink href="#start">Request a proposal</CtaLink><p className="text-sm text-white/70 font-mono">A person replies {setting(s, "contact.reply_promise")}.</p></div>
      <section aria-labelledby="includes" className="space-y-4">
        <h2 id="includes" className="text-2xl font-sans font-bold text-white">What is included</h2>
        <ul className="space-y-2 list-disc pl-6 text-white/70 font-mono">{v.includes.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how" className="text-2xl font-sans font-bold text-white">How it runs</h2>
        <ol className="grid sm:grid-cols-2 gap-4">{v.steps.map((st, i) => (
          <li key={st.title} className="p-4 rounded-xl bg-white/[0.02] border border-white/5"><h3 className="font-sans font-bold text-white"><span className="text-red-500 font-mono mr-2">{String(i + 1).padStart(2, "0")}</span>{st.title}</h3><p className="text-sm text-white/60 font-mono mt-1">{st.text}</p></li>))}</ol>
      </section>
      <section aria-labelledby="pricing" className="space-y-3">
        <h2 id="pricing" className="text-2xl font-sans font-bold text-white">What {inText(v.title)} costs</h2>
        <PriceFrom s={s} slug={v.slug} />
        <dl className="space-y-4">{costs.map((f) => (<div key={f.q} className="p-4 rounded-xl bg-white/[0.02] border border-white/5"><dt className="font-sans font-semibold text-white">{f.q}</dt><dd className="text-sm text-white/70 font-mono mt-2 leading-relaxed">{f.a}{f.source && <> Source: <a href={CREATOR_RATES.url} target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-white">{CREATOR_RATES.publisher}, {CREATOR_RATES.title}</a>.</>}</dd></div>))}</dl>
      </section>
      <section aria-labelledby="faq" className="space-y-4">
        <h2 id="faq" className="text-2xl font-sans font-bold text-white">Questions about {inText(v.title)}</h2>
        <dl className="space-y-4">{v.faq.map((f) => (<div key={f.q} className="p-4 rounded-xl bg-white/[0.02] border border-white/5"><dt className="font-sans font-semibold text-white">{f.q}</dt><dd className="text-sm text-white/60 font-mono mt-2 leading-relaxed">{f.a}</dd></div>))}</dl>
      </section>
      <Proof cases={cases(s)} reviews={publicReviews(s)} />
      <section aria-labelledby="start" className="space-y-4">
        <h2 id="start" className="text-2xl font-sans font-bold text-white">Request a proposal for {inText(v.title)}</h2>
        <div className="grid"><EnquiryForm {...formProps(s, "service", v.slug)} /></div>
        <TrustFacts s={s} />
      </section>
      {spokes.length > 0 && (
        <section aria-labelledby="chains" className="space-y-3">
          <h2 id="chains" className="text-2xl font-sans font-bold text-white">{v.title} by chain</h2>
          <ul className="flex flex-wrap gap-3">{spokes.map((o) => <li key={o.path}><Link href={o.path} className="inline-block px-4 py-2 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:border-red-600/40 hover:text-white">{o.label}</Link></li>)}</ul>
        </section>)}
      <section aria-labelledby="playbooks" className="space-y-4">
        <h2 id="playbooks" className="text-2xl font-sans font-bold text-white">Read before you decide</h2>
        <ul className="grid sm:grid-cols-2 gap-4">{playbooksForService(v.slug).slice(0, 4).map((p) => <li key={p.slug}><PlaybookCard p={p} /></li>)}</ul>
      </section>
      <section aria-labelledby="related" className="space-y-3">
        <h2 id="related" className="text-2xl font-sans font-bold text-white">Related services</h2>
        <ul className="flex flex-wrap gap-3">{others.map((o) => <li key={o.slug}><Link href={`/services/${o.slug}`} className="inline-block px-4 py-2 rounded-full border border-white/10 text-sm font-mono text-white/70 hover:border-red-600/40 hover:text-white">{o.title}</Link></li>)}</ul>
      </section>
    </InnerPage>
  )
}
