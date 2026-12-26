import { robotsTxt } from "@almash/kit/seo"
import { indexTotal, MAX_FILES } from "@almash/kit/src/seo/page-files.ts"
import { env } from "@/lib/env"
import { PRIVATE_PATHS, SITE } from "@/lib/site-seo"
import { firstFiles, seoParts } from "@/server/seo-grid"
import { publishedNotes } from "@/server/notes"

export const dynamic = "force-dynamic"
export async function GET(): Promise<Response> {
  // every index is named; when the lists cannot be read the first one is, and it leads to the strongest files
  const total = env.staging ? 1 : await Promise.all([seoParts(), publishedNotes()]).then(([p, n]) => indexTotal(p, { files: MAX_FILES - firstFiles(n.length).length }), () => 1)
  const sitemaps = ["/sitemap.xml", ...Array.from({ length: total - 1 }, (_, i) => `/sitemaps/index-${i + 2}.xml`)]
  return new Response(robotsTxt({ origin: SITE.origin, privatePaths: PRIVATE_PATHS, sitemaps, closed: env.staging }), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
