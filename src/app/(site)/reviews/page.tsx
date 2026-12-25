import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ReviewCards } from "@/features/case-studies/Proof"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { REVIEWS_PAGE } from "@/lib/pages"
import { publicReviews, site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

export const generateMetadata = async (): Promise<Metadata> => (publicReviews(await site()) ? meta(REVIEWS_PAGE) : { title: "Page not found | TokenRocket", robots: { index: false, follow: true } })

// Published client reviews, from reviews.minimum_to_show on. No rating markup: Google does not show ratings a business collects about itself.
export default async function Reviews() {
  const r = publicReviews(await site())
  if (!r) notFound()
  return (
    <InnerPage title="Client reviews" kicker="Reviews" crumbs={[["Home", "/"], ["Reviews"]]}>
      <JsonLd json={pageGraph({ path: REVIEWS_PAGE.path, trail: [["Home", "/"], ["Reviews"]] })} />
      <p className="text-white/70 font-mono leading-relaxed">{r.average} out of 5 across {r.count} published {r.count === 1 ? "review" : "reviews"}. Only clients with a delivered project can write one, from a private link. We show a name only when they allow it, and we do not change their words.</p>
      <ReviewCards rows={r.rows} />
    </InnerPage>)
}
