import "@almash/kit/blog/blog.css"
import { BlogIndex, indexMeta } from "@almash/kit/blog/pages"
import { NOTES } from "@/features/notes/config"
import { SITE } from "@/lib/site-seo"
import { publishedNotes } from "@/server/notes"

// REQ-085: the quiet blog. No menu item; one small footer link; its posts are in the sitemap. Dark site: the kit's tokens are set here.
export const dynamic = "force-dynamic"
export const generateMetadata = () => indexMeta(SITE, NOTES)
const DARK = { "--bl-ink": "rgb(255 255 255 / 0.82)", "--bl-muted": "rgb(255 255 255 / 0.55)", "--bl-link": "#ef4444" } as React.CSSProperties
export default async function Notes() {
  return <main className="relative z-10 min-h-screen pt-24 pb-20" style={DARK}><BlogIndex cfg={NOTES} posts={await publishedNotes()} seo={SITE} /></main>
}
