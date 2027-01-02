import Link from "next/link"
import { bylineOf, indexMeta } from "@almash/kit/blog/pages"
import { NOTES, NOTES_PATH } from "@/features/notes/config"
import { longDay } from "@/features/playbooks/words"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { SITE, pageGraph } from "@/lib/site-seo"
import { publishedNotes } from "@/server/notes"

// REQ-085: the quiet blog. No menu item; one small footer link; its posts are in the sitemap. With no post the page says so, points
// at the playbooks and is not indexed.
export const dynamic = "force-dynamic"
export const generateMetadata = async () => ({ ...indexMeta(SITE, NOTES), ...((await publishedNotes()).length ? {} : { robots: { index: false, follow: true } }) })
export default async function Notes() {
  const posts = await publishedNotes(), s = await site(), trail = [["Home", "/"], ["Notes"]] as const
  return (
    <InnerPage title="Notes from TokenRocket" kicker="Notes" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: NOTES_PATH, trail: trail as never })} />
      <p className="text-lg text-white/80 font-sans leading-relaxed">Short posts on how a project with us runs: the steps, the rules and the small details. For longer guides, read the <Link href="/playbooks" className="underline underline-offset-4 hover:text-white">playbooks</Link>.</p>
      {posts.length === 0 ? (
        <div className="p-6 rounded-xl border border-white/10 bg-white/[0.03] space-y-2"><h2 className="font-sans font-bold text-white">No notes yet</h2><p className="font-sans text-white/70">The first ones will appear here when they are published. The <Link href="/playbooks" className="underline underline-offset-4 hover:text-white">playbooks</Link> and the <Link href="/guide" className="underline underline-offset-4 hover:text-white">client guide</Link> are ready now.</p></div>
      ) : (
        <ul className="grid gap-4">{posts.map((p) => (
          <li key={p.slug}><Link href={`${NOTES_PATH}/${p.slug}`} className="group block p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-red-600/50">
            <h2 className="text-xl font-sans font-bold text-white group-hover:text-red-400">{p.title}</h2>
            <p className="mt-1 text-xs font-mono text-white/60">{bylineOf(NOTES, p)}{p.publishedAt && <> · <time dateTime={p.publishedAt}>{longDay(p.publishedAt)}</time></>}</p>
            <p className="mt-3 font-sans text-white/75 leading-relaxed">{p.description}</p>
          </Link></li>))}</ul>)}
      <ServiceBar services={s.services} />
    </InnerPage>)
}
