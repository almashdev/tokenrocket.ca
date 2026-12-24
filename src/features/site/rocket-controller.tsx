"use client"

import { useEffect, useRef } from "react"
import { RocketSVG } from "./rocket-svg"

// The home page's rocket. On a wide screen it comes apart one stage a section and idles in the hero; GSAP loads only there,
// after the first paint. On a phone, or with reduced motion, it is a still picture in the hero and nothing is downloaded.
export function RocketController({ section }: { section: number }) {
  const svg = useRef<SVGSVGElement>(null)
  const now = useRef(section)
  const fly = useRef<((to: number) => void) | null>(null)

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || ["reduced", "off"].includes(document.documentElement.dataset.motion ?? "")
    if (still || !window.matchMedia("(min-width: 64rem)").matches) return
    let live = true, stop = () => {}
    void import("gsap").then(({ gsap }) => {
      const r = svg.current
      if (!live || !r) return
      const q = (id: string) => r.querySelector(id), flame = q("#flame"), up = { duration: 0.85, ease: "power3.in", opacity: 0 }
      const tl = gsap.timeline({ paused: true })
      // one second of the timeline a section: nose cone, upper body, lower body, fins, engine
      tl.to(q("#nose-cone"), { ...up, y: -500, rotation: -4 }, 0).to(flame, { scaleY: 1.3, duration: 0.5 }, 0.2)
        .to(q("#body-upper"), { ...up, y: -480, rotation: 3 }, 1).to(flame, { scaleY: 1.7, scaleX: 1.1, duration: 0.5 }, 1.1)
        .to(q("#body-lower"), { ...up, y: -460, rotation: -3 }, 2).to(flame, { scaleY: 2.1, scaleX: 1.25, duration: 0.5 }, 2.1)
        .to(q("#right-fin"), { ...up, y: -420, x: 35, rotation: 12 }, 3).to(q("#left-fin"), { ...up, y: -420, x: -35, rotation: -12 }, 3.08).to(flame, { scaleY: 2.6, scaleX: 1.4, duration: 0.5 }, 3.15)
        .to(q("#engine-nozzle"), { ...up, y: -400 }, 4).to(flame, { y: -500, scaleY: 2.5, scaleX: 1.6, opacity: 0, duration: 0.9, ease: "power3.in" }, 4.05).to({}, { duration: 0.2 }, 5)
      const idle = gsap.to(r, { y: -12, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1, paused: true })
      fly.current = (to) => { gsap.to(tl, { time: Math.min(to, 5), duration: 0.7, ease: "power2.inOut", overwrite: "auto" }); if (to === 0) idle.play(); else idle.pause() }
      fly.current(now.current)
      stop = () => { tl.kill(); idle.kill() }
    }).catch(() => {})
    return () => { live = false; stop(); fly.current = null }
  }, [])
  useEffect(() => { now.current = section; fly.current?.(section) }, [section])

  return <div className="home-rocket__in"><span className="home-rocket__glow" /><RocketSVG ref={svg} /></div>
}
