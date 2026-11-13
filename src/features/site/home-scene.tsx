"use client"

import { useEffect, useState, type ReactNode } from "react"
import { RocketController } from "./rocket-controller"
import { StarField } from "./star-field"

// The animated layer of the home page: the star field and the rocket follow the section in view. The sections
// themselves are rendered on the server and passed in.
export function HomeScene({ children }: { children: ReactNode }) {
  const [currentSection, setCurrentSection] = useState(0)
  useEffect(() => {
    const sections = document.querySelectorAll(".snap-section")
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { const index = Array.from(sections).indexOf(entry.target as Element); if (index !== -1) setCurrentSection(index) }
      })
    }, { threshold: 0.5 })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])
  return (
    <>
      <StarField intensity={currentSection} />
      <div className="hidden lg:block fixed left-0 top-0 w-[35%] h-screen z-10 pointer-events-none" aria-hidden="true">
        <div className="h-full flex items-center justify-center"><RocketController currentSection={currentSection} /></div>
      </div>
      <main className="snap-container">
        <div className="lg:hidden fixed top-20 right-3 z-10 pointer-events-none" aria-hidden="true"><RocketController currentSection={currentSection} isMobile /></div>
        {children}
      </main>
    </>
  )
}
