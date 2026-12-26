import { indexResponse } from "@almash/kit/src/seo/page-files.ts"
import { SITE } from "@/lib/site-seo"
import { firstFiles, seoParts } from "@/server/seo-grid"
import { publishedNotes } from "@/server/notes"
import { guarded } from "@/lib/sitemap-guard"

// The first sitemap index (REQ-071, platform REQ-134): the site's own pages and base pages (pages.xml) and its notes, then every page of the
// grids, the strongest files first. One index names at most 50,000 files; the next ones are /sitemaps/index-2.xml and on, each named in robots.txt.
export const dynamic = "force-dynamic"
export const GET = (): Promise<Response> => guarded(async () => indexResponse(SITE.origin, await seoParts(), 1, { first: firstFiles((await publishedNotes()).length) }), "/sitemap.xml")
