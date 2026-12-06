import { sitemapIndex } from "@almash/kit/seo"
import { SITE } from "@/lib/site-seo"
import { gridFamilies } from "@/server/seo-grid"
import { familyFiles } from "@/lib/seo-grid/grid"
import { corePlaces } from "@/lib/seo-grid/places"
import { sitemapFiles } from "@/lib/seo-grid/crypto"
import { publishedNotes } from "@/server/notes"
import { guarded } from "@/lib/sitemap-guard"

// /sitemap.xml is an index (REQ-071): the fixed pages and the base programmatic pages that pass the quality gate (as before, in
// /sitemaps/pages.xml), then the grid's files by family at 50,000 addresses each. A page is listed only while it passes the gate.
export const dynamic = "force-dynamic"
const headers = { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" }
export const GET = (): Promise<Response> => guarded(async () => {
  const [fam, notes] = await Promise.all([gridFamilies(), publishedNotes()]); const n = corePlaces().length; const hasNotes = notes.length > 0
  const files = [{ path: "/sitemaps/pages.xml" }, { path: "/sitemaps/places.xml" }, ...(hasNotes ? [{ path: "/sitemaps/notes.xml" }] : []), ...(["tr1", "tr4", "compare"] as const).flatMap((k) => Array.from({ length: familyFiles(fam[k], n) }, (_, i) => ({ path: `/sitemaps/${k}-${i + 1}.xml` }))), ...Array.from({ length: sitemapFiles() }, (_, i) => ({ path: `/sitemaps/crypto-${i + 1}.xml` }))]
  return new Response(sitemapIndex(SITE.origin, files), { headers })
}, "/sitemap.xml")
