import { urlset } from "@almash/kit/seo"
import { allPages } from "@/lib/pages"
import { site } from "@/lib/site"
import { SITE } from "@/lib/site-seo"
import { seoSitemap } from "@/server/seo-pages"
import { guarded } from "@/lib/sitemap-guard"

// Only indexable, canonical pages, each with its own content date. Programmatic pages are listed only while they pass
// the quality gate (app.seo_page_state); the kit caps a file at 50,000 addresses, far above this set.
export const dynamic = "force-dynamic"
export const GET = (): Promise<Response> => guarded(async () => {
  const [fixed, gated] = await Promise.all([site().then(allPages), seoSitemap().catch(() => [])])
  const xml = urlset(SITE.origin, [...fixed.map((p) => ({ path: p.path, lastmod: p.lastmod ?? null })), ...gated.map((p) => ({ path: p.path, lastmod: p.lastmod }))])
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } })
}, "/sitemap.xml")
