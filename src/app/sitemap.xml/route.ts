import { urlset } from "@almash/kit/seo"
import { allPages } from "@/lib/pages"
import { site } from "@/lib/site"
import { SITE } from "@/lib/site-seo"

// Only indexable, canonical pages, each with its own content date.
export const dynamic = "force-dynamic"
export async function GET(): Promise<Response> {
  const xml = urlset(SITE.origin, allPages(await site()).map((p) => ({ path: p.path, lastmod: p.lastmod ?? null })))
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
