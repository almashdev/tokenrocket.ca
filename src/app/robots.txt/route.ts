import { robotsTxt } from "@almash/kit/seo"
import { env } from "@/lib/env"
import { PRIVATE_PATHS, SITE } from "@/lib/site-seo"

export const dynamic = "force-dynamic"
export function GET(): Response {
  return new Response(robotsTxt({ origin: SITE.origin, privatePaths: PRIVATE_PATHS, sitemaps: ["/sitemap.xml"], closed: env.staging }), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
