"use client"

import { useEffect, useRef, useState } from "react"
import type { gsap as Gsap } from "gsap"
import { RocketSVG } from "./rocket-svg"

interface RocketControllerProps {
  currentSection: number
  isMobile?: boolean
}

// Each index maps to a second on the master timeline
const SECTION_TIMES = [0, 1, 2, 3, 4, 5]

export function RocketController({ currentSection, isMobile = false }: RocketControllerProps) {
  const rocketRef = useRef<SVGSVGElement>(null)
  const masterTlRef = useRef<ReturnType<typeof Gsap.timeline> | null>(null)
  const idleTweensRef = useRef<Array<ReturnType<typeof Gsap.to>>>([])
  const gsapRef = useRef<typeof Gsap | null>(null)
  // GSAP loads after first paint; with reduced motion the rocket stays whole and still
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let live = true
    import("gsap").then((m) => { if (live) { gsapRef.current = m.gsap; setReady(true) } }).catch(() => {})
    return () => { live = false }
  }, [])

  // Build the master disassembly timeline once on mount
  useEffect(() => {
    const gsap = gsapRef.current
    if (!rocketRef.current || !gsap) return

    const rocket = rocketRef.current
    const parts = {
      noseCone: rocket.querySelector("#nose-cone"),
      bodyUpper: rocket.querySelector("#body-upper"),
      bodyLower: rocket.querySelector("#body-lower"),
      rightFin: rocket.querySelector("#right-fin"),
      leftFin: rocket.querySelector("#left-fin"),
      engineNozzle: rocket.querySelector("#engine-nozzle"),
      flame: rocket.querySelector("#flame"),
    }

    gsap.set(Object.values(parts).filter(Boolean), { clearProps: "all" })

    const tl = gsap.timeline({ paused: true })

    // ── Section 0 → 1: Nose cone launches straight up ───────────────
    tl.to(parts.noseCone, {
      y: -500, rotation: -4, opacity: 0,
      duration: 0.8, ease: "power3.in",
    }, 0)
    tl.to(parts.flame, { scaleY: 1.3, duration: 0.5, ease: "power1.out" }, 0.2)

    // ── Section 1 → 2: Upper body peels away upward ─────────────────
    tl.to(parts.bodyUpper, {
      y: -480, rotation: 3, opacity: 0,
      duration: 0.85, ease: "power3.in",
    }, 1)
    tl.to(parts.flame, { scaleY: 1.7, scaleX: 1.1, duration: 0.5 }, 1.1)

    // ── Section 2 → 3: Lower body lifts off ─────────────────────────
    tl.to(parts.bodyLower, {
      y: -460, rotation: -3, opacity: 0,
      duration: 0.85, ease: "power3.in",
    }, 2)
    tl.to(parts.flame, { scaleY: 2.1, scaleX: 1.25, duration: 0.5 }, 2.1)

    // ── Section 3 → 4: Fins fly up and splay outward ────────────────
    tl.to(parts.rightFin, {
      y: -420, x: 35, rotation: 12, opacity: 0,
      duration: 0.85, ease: "power3.in",
    }, 3)
    tl.to(parts.leftFin, {
      y: -420, x: -35, rotation: -12, opacity: 0,
      duration: 0.85, ease: "power3.in",
    }, 3.08)
    tl.to(parts.flame, { scaleY: 2.6, scaleX: 1.4, duration: 0.5 }, 3.15)

    // ── Section 4 → 5: Engine nozzle + flame blast upward ───────────
    tl.to(parts.engineNozzle, {
      y: -400, opacity: 0,
      duration: 0.8, ease: "power3.in",
    }, 4)
    tl.to(parts.flame, {
      y: -500, scaleY: 2.5, scaleX: 1.6, opacity: 0,
      duration: 0.9, ease: "power3.in",
    }, 4.05)

    // Pad to 5 s
    tl.to({}, { duration: 0.2 }, 5)

    masterTlRef.current = tl

    return () => { tl.kill() }
  }, [ready])

  // Scrub master timeline on section change
  useEffect(() => {
    const tl = masterTlRef.current
    const gsap = gsapRef.current
    if (!tl || !gsap) return

    const targetTime = SECTION_TIMES[Math.min(currentSection, SECTION_TIMES.length - 1)]

    gsap.to(tl, {
      time: targetTime,
      duration: 0.7,
      ease: "power2.inOut",
      overwrite: "auto",
    })
  }, [currentSection, ready])

  // Idle float + flame flicker on section 0
  useEffect(() => {
    const gsap = gsapRef.current
    if (!rocketRef.current || !gsap) return

    const rocket = rocketRef.current
    const flame = rocket.querySelector("#flame")

    idleTweensRef.current.forEach((t) => t.kill())
    idleTweensRef.current = []

    if (currentSection === 0) {
      const floatTween = gsap.to(rocket, {
        y: -12, duration: 2.2,
        ease: "sine.inOut", yoyo: true, repeat: -1,
      })
      const flickerTween = gsap.to(flame, {
        scaleY: 1.12, scaleX: 0.94, duration: 0.28,
        ease: "sine.inOut", yoyo: true, repeat: -1,
        transformOrigin: "50% 0%",
      })
      idleTweensRef.current = [floatTween, flickerTween]
    } else {
      gsap.to(rocket, { y: 0, duration: 0.4, ease: "power2.out", overwrite: "auto" })
    }

    return () => { idleTweensRef.current.forEach((t) => t.kill()) }
  }, [currentSection, ready])

  const glowOpacity = 0.08 + currentSection * 0.07
  const glowBlur = 22 + currentSection * 7

  return (
    <div className={`relative ${isMobile ? "w-20 h-32" : "w-64 h-[460px]"}`}>
      <div
        className="absolute inset-0 rounded-full pointer-events-none transition-all duration-700"
        style={{
          background: `radial-gradient(ellipse at center, rgba(220,38,38,${glowOpacity}) 0%, transparent 68%)`,
          filter: `blur(${isMobile ? Math.round(glowBlur * 0.5) : glowBlur}px)`,
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <RocketSVG
          ref={rocketRef}
          className={`relative z-10 drop-shadow-[0_0_18px_rgba(220,38,38,0.45)] ${
            isMobile ? "w-16 h-28" : "w-52 h-[400px]"
          }`}
        />
      </div>
    </div>
  )
}
