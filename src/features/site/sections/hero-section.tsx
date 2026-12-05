"use client"

import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { ChevronDown } from "lucide-react"
import { LaunchTrack } from "./launch-track"

export function HeroSection() {
  const scrollToSection = (id: string) => {
    const element = document.getElementById(id)
    if (element) {
      element.scrollIntoView({ behavior: "smooth" })
    }
  }

  return (
    <section id="hero" className="snap-section relative flex items-center">
      {/* Content positioned on the right for desktop */}
      <div className="w-full lg:ml-[35%] lg:w-[65%] min-h-[100dvh] flex items-center">
        <div className="w-full max-w-3xl mx-auto px-6 lg:px-12 pt-24 lg:pt-0 pb-12 lg:pb-0">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="space-y-8"
          >
            <svg className="hero-logo" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true" focusable="false">
              <path pathLength="1" d="M32 6 C42 13 48 26 48 38 L48 52 L32 58 L16 52 L16 38 C16 26 22 13 32 6Z" /><circle pathLength="1" cx="32" cy="33" r="8" /><path pathLength="1" d="M16 40 L6 54 L18 49 M48 40 L58 54 L46 49" />
            </svg>
            {/* Tag */}
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-500 text-sm font-mono"
            >
              Web3 Growth Agency
            </motion.span>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.8 }}
              className="text-3xl sm:text-5xl lg:text-6xl font-sans font-extrabold text-white leading-tight text-balance"
            >
              Launch Your Crypto Project{" "}
              <span className="text-red-500">Into Orbit</span>
            </motion.h1>

            {/* Subheadline */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="text-base sm:text-xl text-white/60 font-mono font-light max-w-xl leading-relaxed"
            >
              Marketing, community growth, and launch strategy for Web3 projects. 
              No fluff. No guesswork.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.8 }}
              className="flex flex-col sm:flex-row gap-4 pt-4"
            >
              <Button
                size="lg"
                onClick={() => scrollToSection("contact")}
                className="bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white font-sans font-semibold px-6 py-4 text-base sm:px-8 sm:py-6 sm:text-lg shadow-lg shadow-red-600/25"
              >
                Start a Project
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => scrollToSection("services")}
                className="border-white/20 text-white hover:bg-white/5 font-sans font-semibold px-6 py-4 text-base sm:px-8 sm:py-6 sm:text-lg"
              >
                Explore Services
              </Button>
            </motion.div>
            <LaunchTrack />
          </motion.div>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1, duration: 0.8 }}
        className="absolute bottom-8 left-1/2 lg:left-[67.5%] -translate-x-1/2"
      >
        <motion.button
          onClick={() => scrollToSection("services")}
          aria-label="Scroll to services"
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="text-white/60 hover:text-white/60 transition-colors"
        >
          <ChevronDown size={32} />
        </motion.button>
      </motion.div>
    </section>
  )
}
