import type { Metadata } from "next"
import Link from "next/link"
import { cache } from "react"
import { notFound } from "next/navigation"
import { HANDLE_RE } from "@almash/kit/personal-page/model"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { Seen } from "@/features/personal-page/Seen"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { firstName, personInfo, photoUrl } from "@/lib/team"
import { site } from "@/lib/site"
import { meta, pageGraph, SITE } from "@/lib/site-seo"
import { publicPage } from "@/server/personal-page"

type Props = { params: Promise<{ handle: string }> }
const read = cache(publicPage)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await read((await params).handle)
  if (!d) return { title: "Page not found | TokenRocket", robots: { index: false, follow: true } }
  const { title, description, path } = personInfo(d)
  return meta({ title, description, path })
}

// One person of the team: who they are, the services they work on and the enquiry form, which reaches them. The proxy opens the
// same page for the person's own domain (its name in place of the handle); the form's bot check works on the site's own address only.
export default async function PersonPage({ params }: Props) {
  const at = (await params).handle, d = await read(at)
  if (!d) notFound()
  const s = await site(), first = firstName(d.name), { path, description } = personInfo(d), url = SITE.origin + path
  const services = d.items.flatMap((slug) => s.services.filter((v) => v.slug === slug)), photo = d.photo_key ? photoUrl(d.handle, d.photo_key) : null
  const node = { "@type": "ProfilePage", "@id": `${url}#profile`, url, dateModified: d.updated_at, mainEntity: { "@type": "Person", "@id": `${url}#person`, name: d.name, url, description: d.headline ?? description,
    ...(photo ? { image: SITE.origin + photo } : {}), worksFor: { "@id": `${SITE.origin}/#organization` } } }
  const h2 = "text-2xl font-sans font-bold text-white"
  return (
    <InnerPage title={d.name} kicker="Our team" crumbs={[["Home", "/"], ["About", "/about"], [d.name]]}>
      <JsonLd json={pageGraph({ path, trail: [["Home", "/"], ["About", "/about"], [d.name]], nodes: [node] })} />
      <div className="flex flex-col sm:flex-row gap-6 sm:gap-8 items-start">
        {photo && <img src={photo} alt={d.name} width={640} height={640} className="w-40 sm:w-48 aspect-square shrink-0 rounded-xl border border-white/10 object-cover" />}
        <div className="space-y-4 min-w-0">
          {d.headline && <p className="text-lg text-white font-sans font-semibold">{d.headline}</p>}
          {d.bio && <p className="text-white/80 font-mono leading-relaxed whitespace-pre-line">{d.bio}</p>}
          <p><a href="#write" className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Write to {first}</a></p>
        </div>
      </div>
      {services.length > 0 && <section aria-labelledby="services" className="space-y-4"><h2 id="services" className={h2}>What {first} works on</h2>
        <ul className="grid gap-4 sm:grid-cols-2">{services.map((v) => <li key={v.slug} className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-2"><Link href={`/services/${v.slug}`} className="font-sans font-bold text-white underline underline-offset-4 hover:text-red-400">{v.title}</Link><p className="font-mono text-sm text-white/70">{v.summary}</p></li>)}</ul></section>}
      <section id="write" aria-labelledby="write-title" className="space-y-4 scroll-mt-24"><h2 id="write-title" className={h2}>Tell {first} about your project</h2>
        {HANDLE_RE.test(at) ? <><p className="text-white/80 font-mono leading-relaxed">Your message goes straight to {first}.</p><Seen handle={d.handle} /><EnquiryForm {...formProps(s, "page")} page={{ handle: d.handle, first }} /></>
          : <p><a href={`${url}#write`} className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Open the form on tokenrocket.ca</a></p>}</section>
      {d.badge && <p className="font-mono text-xs text-white/60">Powered by <a href={SITE.origin} className="underline">TokenRocket</a></p>}
    </InnerPage>)
}
