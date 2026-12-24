import { notFound } from "next/navigation"
import { render } from "@almash/kit/guides"
import { InnerPage, JsonLd, Prose } from "./inner-shell"
import { site } from "@/lib/site"
import { operatedBy } from "@/lib/site-types"
import { pageGraph } from "@/lib/site-seo"

// Legal texts are managed in the database; the published version is rendered through the kit's safe Markdown subset.
export async function LegalPage({ code }: { code: "privacy" | "terms" }) {
  const s = await site(), l = s.legal.find((x) => x.code === code)
  if (!l) notFound()
  const html = render(l.body).html
  return (
    <InnerPage title={l.title} crumbs={[["Home", "/"], [l.title]]}>
      <JsonLd json={pageGraph({ path: `/${code}`, trail: [["Home", "/"], [l.title]] })} />
      <p className="text-sm text-white/50 font-mono">Last updated <time dateTime={l.published_at}>{new Date(l.published_at).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Toronto" })}</time></p>
      <p className="text-sm text-white/70 font-mono">{operatedBy(s)}</p>
      <Prose><div dangerouslySetInnerHTML={{ __html: html }} /></Prose>
    </InnerPage>
  )
}
