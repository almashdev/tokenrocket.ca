import "@almash/kit/blog/blog.css"
import Link from "next/link"
import { notFound } from "next/navigation"
import { BlogPostView, postMeta } from "@almash/kit/blog/pages"
import { NOTES } from "@/features/notes/config"
import { JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { pageGraph, SITE } from "@/lib/site-seo"
import { publishedNote } from "@/server/notes"

export const dynamic = "force-dynamic"
interface Props { params: Promise<{ slug: string }> }
const DARK = { "--bl-ink": "rgb(255 255 255 / 0.82)", "--bl-muted": "rgb(255 255 255 / 0.55)", "--bl-link": "#ef4444" } as React.CSSProperties
export async function generateMetadata({ params }: Props) {
  const p = await publishedNote((await params).slug)
  return p ? postMeta(SITE, NOTES, p) : { title: "Not found", robots: { index: false } }
}
export default async function Note({ params }: Props) {
  const p = await publishedNote((await params).slug)
  if (!p) notFound()
  const s = await site()
  return <main className="relative z-10 min-h-screen pt-24 pb-20" style={DARK}><JsonLd json={pageGraph({ path: `/notes/${p.slug}` })} /><BlogPostView seo={SITE} cfg={NOTES} post={p} /><div className="s-col mt-8 space-y-6"><ServiceBar services={s.services} /><p className="font-sans text-white/70"><Link href="/notes" className="underline underline-offset-4 hover:text-white">All notes</Link> · <Link href="/playbooks" className="underline underline-offset-4 hover:text-white">Playbooks</Link> · <Link href="/contact" className="underline underline-offset-4 hover:text-white">Start a project</Link></p></div></main>
}
