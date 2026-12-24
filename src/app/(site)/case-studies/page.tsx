import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CaseCards } from "@/features/case-studies/Proof"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { CASES_PAGE } from "@/lib/pages"
import { cases, site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

const GONE: Metadata = { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
export const generateMetadata = async (): Promise<Metadata> => (cases(await site()).length ? meta(CASES_PAGE) : GONE)

// Published case studies, each approved word for word by its client. With none published there is no page.
export default async function CaseStudies() {
  const rows = cases(await site())
  if (!rows.length) notFound()
  return (
    <InnerPage title="Case studies" kicker="Our work" crumbs={[["Home", "/"], ["Case studies"]]}>
      <JsonLd json={pageGraph({ path: CASES_PAGE.path, trail: [["Home", "/"], ["Case studies"]] })} />
      <p className="text-white/70 font-mono leading-relaxed">Real projects. Each client read and approved the text, and every figure comes from a weekly report we published to them. Results differ from project to project.</p>
      <CaseCards rows={rows} />
      <p><Link href="/contact" className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Start a project</Link></p>
    </InnerPage>)
}
