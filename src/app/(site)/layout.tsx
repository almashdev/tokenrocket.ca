import type { ReactNode } from "react"
import { Navigation } from "@/features/site/navigation"
import { Footer } from "@/features/site/footer"
import { Beacon } from "@/features/site/beacon"
import { CookieNotice } from "@/features/site/cookie-notice"
import { Lens } from "@/features/site/lens"
import { UnsentForms } from "@/features/site/unsent-forms"
import { JarGame } from "@/features/game/JarGame"
import "@almash/kit/search/search.css"
import "@almash/kit/chat/chat.css"
import "@almash/kit/ui/float.css"
import { KeepPlace } from "@almash/kit/ui/keep-place"
import { ChatWidget } from "@almash/kit/chat/widget"
import "@/features/site/site.css"
import { cases, publicReviews, setting, site, telegramUrl } from "@/lib/site"

export const dynamic = "force-dynamic"
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const s = await site()
  return (
    <>
      <UnsentForms />
      <div className="site-chrome"><Navigation /></div>
      <div className="site">{children}</div>
      <Footer services={s.services.map(({ slug, title }) => ({ slug, title }))} telegram={telegramUrl(s)} note={setting(s, "compliance.footer_note")} legalName={setting(s, "brand.legal_name")} work={[...(cases(s).length ? [["Case studies", "/case-studies"] as [string, string]] : []), ...(publicReviews(s) ? [["Reviews", "/reviews"] as [string, string]] : [])]} />
      <KeepPlace />
      <Beacon />
      <Lens />
      <ChatWidget brand="TokenRocket" emailOnly />
      <CookieNotice />
      <JarGame />
    </>
  )
}
