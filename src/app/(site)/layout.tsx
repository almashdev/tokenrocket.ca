import type { ReactNode } from "react"
import { Navigation } from "@/features/site/navigation"
import { Footer } from "@/features/site/footer"
import { Beacon } from "@/features/site/beacon"
import { CookieNotice } from "@/features/site/cookie-notice"
import "@almash/kit/search/search.css"
import { setting, site, telegramUrl } from "@/lib/site"

export const dynamic = "force-dynamic"
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const s = await site()
  return (
    <>
      <Navigation />
      {children}
      <Footer telegram={telegramUrl(s)} note={setting(s, "compliance.footer_note")} legalName={setting(s, "brand.legal_name")} />
      <Beacon />
      <CookieNotice />
    </>
  )
}
