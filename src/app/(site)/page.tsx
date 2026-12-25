import type { Metadata } from "next"
import { HomeRocket } from "@/features/site/home-scene"
import { HeroSection } from "@/features/site/sections/hero-section"
import { ServicesSection } from "@/features/site/sections/services-section"
import { ProcessSection } from "@/features/site/sections/process-section"
import { ResultsSection } from "@/features/site/sections/results-section"
import { AboutSection } from "@/features/site/sections/about-section"
import { ContactSection } from "@/features/site/sections/contact-section"
import { Proof } from "@/features/case-studies/Proof"
import { JsonLd } from "@/features/site/inner-shell"
import { formProps } from "@/features/site/form-props"
import { pageInfo } from "@/lib/pages"
import { cases, publicReviews, setting, site, telegramUrl } from "@/lib/site"
import { meta, pageGraph, SITE } from "@/lib/site-seo"

const info = pageInfo("/")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/", rawTitle: true })

export default async function Home() {
  const s = await site()
  const tg = telegramUrl(s)
  const items = { "@type": "ItemList", name: "TokenRocket Services", itemListElement: s.services.map((v, i) => ({ "@type": "ListItem", position: i + 1, name: v.title, description: v.summary, url: `${SITE.origin}/services/${v.slug}` })) }
  return (
    <>
      <JsonLd json={pageGraph({ path: "/", profiles: tg ? [tg] : [], nodes: [items] })} />
      <div className="home-sky" aria-hidden="true" />
      <main className="home">
        <HomeRocket />
        <HeroSection replyPromise={setting(s, "contact.reply_promise")} />
        <ServicesSection services={s.services.map(({ slug, title, summary, outcome, icon }) => ({ slug, title, summary, outcome, icon }))} />
        <ProcessSection />
        <ResultsSection s={s} />
        {(cases(s).length > 0 || publicReviews(s)) && <div className="home-col"><Proof cases={cases(s)} reviews={publicReviews(s)} /></div>}
        <AboutSection />
        <ContactSection form={formProps(s, "home")} telegram={tg} />
      </main>
    </>
  )
}
