import { urlset } from "@almash/kit/seo"
import { fileResponse, indexResponse, SITEMAP_HEADERS, sitemapLane } from "@almash/kit/src/seo/page-files.ts"
import { allPages } from "@/lib/pages"
import { site } from "@/lib/site"
import { seoSitemap } from "@/server/seo-pages"
import { LETTERS } from "@/lib/seo-grid/crypto"
import { guarded } from "@/lib/sitemap-guard"
import { SITE } from "@/lib/site-seo"
import { firstFiles, gridBases, seoParts } from "@/server/seo-grid"
import { publishedNotes } from "@/server/notes"
import { NOTES_PATH } from "@/features/notes/config"

// One sitemap file: pages.xml (the site's own pages, the base pages, the letters), notes.xml, index-<n>.xml from the second index on, or
// <family>-<n>.xml, 50,000 addresses worked out from the number (lib/seo-grid/parts.ts). At most two are made at once: readers go first.
export const dynamic = "force-dynamic"
const OWN = { ...SITEMAP_HEADERS, "cache-control": "public, max-age=3600" }
export const GET = async (_req: Request, { params }: { params: Promise<{ file: string }> }) => {
  const name = (await params).file, index = /^index-([2-9]|[1-9]\d{1,3})\.xml$/.exec(name)
  return guarded(() => sitemapLane(async () => {
    if (name === "pages.xml") {
      const [fixed, bases, compares] = await Promise.all([site().then(allPages), seoSitemap().catch(() => []), gridBases().then((b) => b.compares, () => [])])
      return new Response(urlset(SITE.origin, [...fixed.map((p) => ({ path: p.path, lastmod: p.lastmod ?? null })), ...bases.map((p) => ({ path: p.path, lastmod: p.lastmod })), ...compares.map((path) => ({ path, lastmod: null })), ...LETTERS.map((l) => ({ path: `/crypto-list/${l}`, lastmod: null }))]), { headers: OWN })
    }
    if (name === "notes.xml") { // REQ-085: the quiet blog
      const notes = await publishedNotes()
      if (!notes.length) return new Response("Not found", { status: 404 }) // an empty file is not listed in the index
      return new Response(urlset(SITE.origin, [{ path: NOTES_PATH, lastmod: notes[0]!.updatedAt }, ...notes.map((n) => ({ path: `${NOTES_PATH}/${n.slug}`, lastmod: n.updatedAt }))]), { headers: OWN })
    }
    if (index) return indexResponse(SITE.origin, await seoParts(), Number(index[1]), { first: firstFiles((await publishedNotes()).length) })
    return fileResponse(SITE.origin, await seoParts(), name)
  }), `/sitemaps/${name}`)
}
