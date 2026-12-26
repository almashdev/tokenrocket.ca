import { urlset } from "@almash/kit/seo"
import { allPages } from "@/lib/pages"
import { site } from "@/lib/site"
import { seoSitemap } from "@/server/seo-pages"
import { familyFiles, familyTotal, familyUrl, FILE_SIZE, perBase } from "@/lib/seo-grid/grid"
import { corePlaces } from "@/lib/seo-grid/places"
import { LETTERS, FILE_SIZE as CRYPTO_FILE, sitemapAt, sitemapFiles, sitemapTotal } from "@/lib/seo-grid/crypto"
import { guarded } from "@/lib/sitemap-guard"
import { SITE } from "@/lib/site-seo"
import { foundUrls } from "@/server/found-urls"
import { gridFamilies } from "@/server/seo-grid"
import { publishedNotes } from "@/server/notes"
import { NOTES_PATH } from "@/features/notes/config"

// REQ-071: the grid's sitemap files, decoded from their number (base page major, 50,000 addresses a file):
// tr1-N.xml, tr4-N.xml (service and cost variants), compare-N.xml and places.xml (the place hubs of the core).
export const dynamic = "force-dynamic"
export const GET = (_req: Request, { params }: { params: Promise<{ file: string }> }) => guarded(async () => {
  const name = (await params).file
  const headers = { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" }
  const core = corePlaces().map((p) => p.slug)
  if (name === "pages.xml") {
    const [fixed, gated, kept] = await Promise.all([site().then(allPages), seoSitemap().catch(() => []), foundUrls().catch(() => [])])
    return new Response(urlset(SITE.origin, [...fixed.map((p) => ({ path: p.path, lastmod: p.lastmod ?? null })), ...gated.map((p) => ({ path: p.path, lastmod: p.lastmod })), ...(await gridFamilies()).compare.bases.map((b) => ({ path: b, lastmod: null })), ...LETTERS.map((l) => ({ path: `/crypto-list/${l}`, lastmod: null })), ...kept.map((p) => ({ path: p, lastmod: null }))]), { headers })
  }
  if (name === "notes.xml") { // REQ-085: the quiet blog
    const notes = await publishedNotes()
    if (!notes.length) return new Response("Not found", { status: 404 }) // an empty file is not listed in the index
    return new Response(urlset(SITE.origin, notes.length ? [{ path: NOTES_PATH, lastmod: notes[0]!.updatedAt }, ...notes.map((n) => ({ path: `${NOTES_PATH}/${n.slug}`, lastmod: n.updatedAt }))] : []), { headers })
  }
  if (name === "places.xml") return new Response(urlset(SITE.origin, core.map((s) => ({ path: `/in/${s}`, lastmod: null }))), { headers })
  const cm = /^crypto-(\d{1,6})\.xml$/.exec(name)
  if (cm) { // REQ-080: coin pages with no place, 50,000 addresses a file
    const n = Number(cm[1]); if (!n || n > sitemapFiles()) return new Response("Not found", { status: 404 })
    const from = (n - 1) * CRYPTO_FILE, to = Math.min(from + CRYPTO_FILE, sitemapTotal())
    return new Response(urlset(SITE.origin, Array.from({ length: to - from }, (_, i) => ({ path: sitemapAt(from + i), lastmod: null }))), { headers })
  }
  const m = /^(tr1|tr4|compare)-(\d{1,6})\.xml$/.exec(name); if (!m) return new Response("Not found", { status: 404 })
  const fam = await gridFamilies(); const f = fam[m[1] as "tr1" | "tr4" | "compare"]; const n = Number(m[2])
  if (!n || n > familyFiles(f, core.length)) return new Response("Not found", { status: 404 })
  const from = (n - 1) * FILE_SIZE, to = Math.min(from + FILE_SIZE, familyTotal(f, core.length))
  const per = perBase(core.length, f.stages)
  return new Response(urlset(SITE.origin, Array.from({ length: to - from }, (_, i) => ({ path: familyUrl(f, from + i, core), lastmod: fam.lastmod.get(f.bases[Math.floor((from + i) / per)]!) ?? null }))), { headers })
}, "/sitemaps")
