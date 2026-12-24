import "@almash/kit/learn/learn.css"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { GuideBook } from "@almash/kit/learn/ui"
import { JsonLd } from "@/features/site/inner-shell"
import { CtaBand } from "@/features/site/ui"
import { learn } from "@/features/learn/server"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph } from "@/lib/site-seo"

export const dynamic = "force-dynamic"
const info = pageInfo("/guide")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/guide" })

export default async function Guide() {
  const g = await learn.publicGuide("client").catch(() => null)
  if (!g) notFound()
  return (
    <main className="relative z-10 min-h-screen pt-24 pb-20"><div className="max-w-4xl mx-auto px-6 lg:px-8">
      <JsonLd json={pageGraph({ path: "/guide", trail: [["Home", "/"], ["Client guide"]] })} />
      <div className="guide-dark"><GuideBook guides={[g]} portal={g.portal} base="/guide" /></div>
      <div className="mt-8"><CtaBand /></div>
    </div></main>
  )
}
