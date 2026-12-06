"use client"

import { useState, useEffect } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Menu, X } from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { SiteSearch } from "@almash/kit/search/widget"

export function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const router = useRouter()
  const search = <SiteSearch brand="TokenRocket" groups={{ services: "Services", pages: "Pages", portals: "Sign in" }} navigate={router.push} placeholder="A service, a page, sign in" />

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const go = (id: string) => (e: React.MouseEvent) => {
    const element = document.getElementById(id)
    setIsMobileMenuOpen(false)
    if (element) {
      e.preventDefault()
      element.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  const navLinks = [
    { label: "Services", id: "services" },
    { label: "Process", id: "process" },
    { label: "Results", id: "results" },
    { label: "About", id: "about" },
  ]

  return (
    <>
      <nav
        aria-label="Main navigation"
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled ? "bg-white/98 backdrop-blur-lg shadow-sm" : "bg-white/95 backdrop-blur-sm"
        } border-b border-gray-200`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <a href="/" onClick={go("hero")} className="flex items-center group">
              <Image
                src="/images/logo-tr-320.png"
                alt="TokenRocket Web3 Growth Agency"
                width={320}
                height={186}
                className="h-12 w-auto group-hover:opacity-80 transition-opacity"
              />
            </a>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <a
                  key={link.id}
                  href={`/#${link.id}`}
                  onClick={go(link.id)}
                  className="text-sm text-gray-600 hover:text-red-600 transition-colors font-sans font-semibold tracking-wide"
                >
                  {link.label}
                </a>
              ))}
              <Button asChild size="sm" className="bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">
                <a href="/contact" onClick={go("contact")} data-track="cta">Start a Project</a>
              </Button>
            </div>

            {/* Search (one instance, every width) and the mobile menu button */}
            <div className="flex items-center gap-1">
            {search}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={isMobileMenuOpen}
              className="md:hidden p-2 -mr-2 text-gray-700 hover:text-red-600 transition-colors"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
            </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 md:hidden"
          >
            <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
            <motion.div
              initial={{ y: -8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              data-testid="mobile-menu" className="fixed top-16 left-0 right-0 bg-white border-b border-gray-200 p-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] space-y-2 max-h-[calc(100dvh-4rem)] overflow-y-auto [overflow-wrap:anywhere]"
            >
              {navLinks.map((link) => (
                <a
                  key={link.id}
                  href={`/#${link.id}`}
                  onClick={go(link.id)}
                  className="block w-full text-left text-gray-700 hover:text-red-600 transition-colors font-sans font-medium py-3 border-b border-gray-100"
                >
                  {link.label}
                </a>
              ))}
              <Button asChild className="w-full bg-red-600 hover:bg-red-700 text-white font-sans mt-4">
                <a href="/contact" onClick={go("contact")} data-track="cta">Start a Project</a>
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
