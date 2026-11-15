import type { Metadata } from "next"
import Link from "next/link"
import { faq } from "@almash/kit/seo"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { GENERAL_FAQ } from "@/features/site/faq"
import { pageInfo } from "@/lib/pages"
import { site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

const info = pageInfo("/faq")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/faq" })

export default async function FaqPage() {
  const s = await site()
  const groups = [{ title: "Working with TokenRocket", items: GENERAL_FAQ }, ...s.services.filter((v) => v.faq.length).map((v) => ({ title: v.title, slug: v.slug, items: v.faq }))]
  const all = groups.flatMap((g) => g.items).map((f) => ({ question: f.q, answer: f.a }))
  return (
    <InnerPage title="Questions and Answers" kicker="FAQ" crumbs={[["Home", "/"], ["FAQ"]]}>
      <JsonLd json={pageGraph({ path: "/faq", trail: [["Home", "/"], ["FAQ"]], nodes: [faq(all)] })} />
      {groups.map((g) => (
        <section key={g.title} className="space-y-4">
          <h2 className="text-2xl font-bold text-white">{"slug" in g ? <Link className="hover:text-red-500" href={`/services/${g.slug}`}>{g.title}</Link> : g.title}</h2>
          {g.items.map((f) => (<div key={f.q}><h3 className="font-bold text-white/90">{f.q}</h3><p className="text-white/70 font-mono leading-relaxed">{f.a}</p></div>))}
        </section>
      ))}
      <p className="text-white/70 font-mono">Still have a question? <Link className="underline hover:text-red-500" href="/contact">Start a project</Link> and ask it there.</p>
    </InnerPage>
  )
}
