"use client"

import { Navigation } from "@/components/navigation"
import { RocketController } from "@/components/rocket-controller"
import { HeroSection } from "@/components/sections/hero-section"
import { ServicesSection } from "@/components/sections/services-section"
import { ProcessSection } from "@/components/sections/process-section"
import { ResultsSection } from "@/components/sections/results-section"
import { AboutSection } from "@/components/sections/about-section"
import { ContactSection } from "@/components/sections/contact-section"
import { Footer } from "@/components/footer"
import { StarField } from "@/components/star-field"
import { useEffect, useState } from "react"

export default function Home() {
  const [currentSection, setCurrentSection] = useState(0)

  useEffect(() => {
    const sections = document.querySelectorAll('.snap-section')
    
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Array.from(sections).indexOf(entry.target as Element)
            if (index !== -1) {
              setCurrentSection(index)
            }
          }
        })
      },
      { threshold: 0.5 }
    )

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <StarField intensity={currentSection} />
      <Navigation />
      
      {/* Desktop: Fixed rocket on left */}
      <div className="hidden lg:block fixed left-0 top-0 w-[35%] h-screen z-10 pointer-events-none">
        <div className="h-full flex items-center justify-center">
          <RocketController currentSection={currentSection} />
        </div>
      </div>

      {/* Main scrollable content */}
      <main className="snap-container">
        {/* Mobile: Rocket integrated into hero */}
        <div className="lg:hidden fixed top-20 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <RocketController currentSection={currentSection} isMobile />
        </div>

        <HeroSection />
        <ServicesSection />
        <ProcessSection />
        <ResultsSection />
        <AboutSection />
        <ContactSection />
      </main>
      
      <Footer />
    </>
  )
}
