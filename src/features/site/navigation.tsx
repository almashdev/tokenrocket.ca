"use client"

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { Button } from "@/components/ui/button"
import { Menu, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { SiteSearch } from "@almash/kit/search/widget"
import { SiteMenu } from "@almash/kit/site-menu"
import { MENU } from "./menu"

// Start a Project goes to the form on this page when it has one (it knows the service), else to the contact page.
const toForm = (e: MouseEvent) => { const f = document.getElementById("contact") ?? document.getElementById("start"); if (f) { e.preventDefault(); f.scrollIntoView({ block: "start" }) } }

export function Navigation() {
  const [open, setOpen] = useState(false)
  const burger = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); burger.current?.focus() } }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [open])
  return (
    <>
      <nav aria-label="Main navigation" className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="s-bar max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 h-16">
          <Link href="/" className="shrink-0"><Image src="/images/logo-tr-320.webp" alt="TokenRocket Web3 Marketing Agency" width={320} height={186} className="h-12 w-auto hover:opacity-80 transition-opacity" /></Link>
          <div className="hidden lg:block font-sans font-semibold tracking-wide text-gray-600" style={{ "--sm-fg": "#4b5563", "--sm-hover": "#dc2626", "--sm-panel-bg": "#fff", "--sm-panel-fg": "#111827", "--sm-gap": "1.75rem", "--sm-size": ".875rem" } as CSSProperties}><SiteMenu items={MENU} /></div>
          <div className="flex items-center gap-1 lg:gap-3">
            <div className="s-search"><SiteSearch brand="TokenRocket" groups={{ services: "Services", pages: "Pages", portals: "Sign in" }} navigate={router.push} placeholder="A service, a page, sign in" /></div>
            {/* in the bar at every width: it is always one tap away and never lies over the page */}
            <Button asChild size="sm" className="h-10 px-3 sm:px-4 bg-red-600 hover:bg-red-700 text-white font-sans font-semibold"><Link href="/contact" onClick={toForm} data-track="cta">Start a Project</Link></Button>
            <button ref={burger} type="button" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="lg:hidden grid place-items-center size-11 -mr-2 text-gray-700 hover:text-red-600">
              {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </nav>
      {open && (
        <div className="lg:hidden">
          <div className="fixed inset-0 z-40 bg-black/80" onClick={() => setOpen(false)} />
          <div data-testid="mobile-menu" className="s-menu fixed z-40 top-16 left-0 right-0 bg-white border-b border-gray-200 p-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] max-h-[calc(100dvh-4rem)] overflow-y-auto [overflow-wrap:anywhere] text-gray-700 font-sans" style={{ "--sm-fg": "#374151", "--sm-hover": "#dc2626", "--sm-border": "#e5e7eb" } as CSSProperties}>
            <SiteMenu items={MENU} variant="stack" onNavigate={() => setOpen(false)} />
            <Link href="/account" onClick={() => setOpen(false)} className="block py-3 border-t border-gray-200 mt-2">Client sign-in</Link>
          </div>
        </div>
      )}
    </>
  )
}
