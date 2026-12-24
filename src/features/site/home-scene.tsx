"use client"

import { useEffect, useState } from "react"
import { RocketController } from "./rocket-controller"

// The rocket follows the section that crosses the middle of the screen. The sections themselves are server-rendered.
export function HomeRocket() {
  const [section, setSection] = useState(0)
  useEffect(() => {
    const all = [...document.querySelectorAll(".home > section")]
    const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setSection(all.indexOf(e.target)) }, { rootMargin: "-50% 0px -50% 0px" })
    all.forEach((s) => seen.observe(s))
    return () => seen.disconnect()
  }, [])
  return <div className="home-rocket" aria-hidden="true"><RocketController section={section} /></div>
}
