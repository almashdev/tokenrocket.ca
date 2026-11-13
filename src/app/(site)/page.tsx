"use client"

import { Navigation } from "@/features/site/navigation"
import { RocketController } from "@/features/site/rocket-controller"
import { HeroSection } from "@/features/site/sections/hero-section"
import { ServicesSection } from "@/features/site/sections/services-section"
import { ProcessSection } from "@/features/site/sections/process-section"
import { ResultsSection } from "@/features/site/sections/results-section"
import { AboutSection } from "@/features/site/sections/about-section"
import { ContactSection } from "@/features/site/sections/contact-section"
import { Footer } from "@/features/site/footer"
import { StarField } from "@/features/site/star-field"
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
        {/* Mobile: Small rocket in top-right corner */}
        <div className="lg:hidden fixed top-20 right-3 z-10 pointer-events-none">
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
