"use client"

import { useEffect, useRef } from "react"
import { gsap } from "gsap"
import { RocketSVG } from "./rocket-svg"

interface RocketControllerProps {
  currentSection: number
  isMobile?: boolean
}

// How many seconds into the master timeline each section maps to
const SECTION_TIMES = [0, 1, 2, 3, 4, 5]

export function RocketController({ currentSection, isMobile = false }: RocketControllerProps) {
  const rocketRef = useRef<SVGSVGElement>(null)
  const masterTlRef = useRef<gsap.core.Timeline | null>(null)
  const idleTweensRef = useRef<gsap.core.Tween[]>([])

  // Build the master disassembly timeline once on mount
  useEffect(() => {
    if (!rocketRef.current) return

    const rocket = rocketRef.current
    const parts = {
      rightFin: rocket.querySelector("#right-fin"),
      leftFin: rocket.querySelector("#left-fin"),
      bodyLower: rocket.querySelector("#body-lower"),
      bodyUpper: rocket.querySelector("#body-upper"),
      noseCone: rocket.querySelector("#nose-cone"),
      engineNozzle: rocket.querySelector("#engine-nozzle"),
      engineCore: rocket.querySelector("#engine-core"),
      flame: rocket.querySelector("#flame"),
    }

    // Ensure clean initial state
    gsap.set(Object.values(parts).filter(Boolean), {
      clearProps: "all",
    })

    const tl = gsap.timeline({ paused: true })

    // ── Section 0 → 1: fins break away ──────────────────────────────
    tl.to(
      parts.rightFin,
      { x: 160, y: -55, rotation: 50, opacity: 0, duration: 0.85, ease: "power2.out" },
      0
    )
    tl.to(
      parts.leftFin,
      { x: -160, y: -35, rotation: -65, opacity: 0, duration: 0.85, ease: "power2.out" },
      0.08
    )
    // Engine core brightens
    tl.to(parts.engineCore, { scale: 1.3, duration: 0.5, ease: "power1.out" }, 0.2)
    // Flame elongates slightly
    tl.to(parts.flame, { scaleY: 1.25, duration: 0.5, ease: "power1.out" }, 0.2)

    // ── Section 1 → 2: lower body detaches ──────────────────────────
    tl.to(
      parts.bodyLower,
      { x: -110, y: 65, rotation: -28, opacity: 0, duration: 0.85, ease: "power2.out" },
      1
    )
    tl.to(parts.engineCore, { scale: 1.6, duration: 0.5 }, 1.1)
    tl.to(parts.flame, { scaleY: 1.5, scaleX: 1.15, duration: 0.5 }, 1.1)

    // ── Section 2 → 3: upper body separates ─────────────────────────
    tl.to(
      parts.bodyUpper,
      { x: 130, y: -90, rotation: 38, opacity: 0, duration: 0.85, ease: "power2.out" },
      2
    )
    tl.to(parts.flame, { scaleY: 1.8, scaleX: 1.25, duration: 0.5 }, 2.15)
    tl.to(parts.engineCore, { scale: 1.9, duration: 0.5 }, 2.15)

    // ── Section 3 → 4: nose cone jettisons, nozzle falls away ───────
    tl.to(
      parts.noseCone,
      { y: -220, x: 20, rotation: 18, opacity: 0, duration: 1.0, ease: "power2.out" },
      3
    )
    tl.to(
      parts.engineNozzle,
      { y: 120, opacity: 0, duration: 0.85, ease: "power2.in" },
      3.2
    )
    tl.to(parts.flame, { scaleY: 2.2, scaleX: 1.5, duration: 0.6 }, 3.3)

    // ── Section 4 → 5: engine core blazes, flame expands ────────────
    tl.to(parts.engineCore, { scale: 2.8, duration: 0.7, ease: "power2.out" }, 4)
    tl.to(parts.flame, { scaleY: 3.0, scaleX: 2.0, opacity: 0.7, duration: 0.7 }, 4)

    // Pad timeline to exactly 5 s so SECTION_TIMES[5] = 5 is reachable
    tl.to({}, { duration: 0.2 }, 5)

    masterTlRef.current = tl

    return () => {
      tl.kill()
    }
  }, [])

  // Scrub the master timeline when section changes
  useEffect(() => {
    const tl = masterTlRef.current
    if (!tl) return

    const targetTime = SECTION_TIMES[Math.min(currentSection, SECTION_TIMES.length - 1)]

    gsap.to(tl, {
      time: targetTime,
      duration: 0.75,
      ease: "power2.inOut",
      overwrite: "auto",
    })
  }, [currentSection])

  // Idle animations — floating rocket + flame flicker on section 0
  useEffect(() => {
    if (!rocketRef.current) return

    const rocket = rocketRef.current
    const flame = rocket.querySelector("#flame")

    // Kill previous idle tweens
    idleTweensRef.current.forEach((t) => t.kill())
    idleTweensRef.current = []

    if (currentSection === 0) {
      const floatTween = gsap.to(rocket, {
        y: -12,
        duration: 2.2,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
      })
      const flickerTween = gsap.to(flame, {
        scaleY: 1.12,
        scaleX: 0.94,
        duration: 0.28,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        transformOrigin: "50% 0%",
      })
      idleTweensRef.current = [floatTween, flickerTween]
    } else {
      // Stop floating, snap to baseline
      gsap.to(rocket, { y: 0, duration: 0.4, ease: "power2.out", overwrite: "auto" })
    }

    return () => {
      idleTweensRef.current.forEach((t) => t.kill())
    }
  }, [currentSection])

  const glowOpacity = 0.08 + currentSection * 0.07
  const glowBlur = 22 + currentSection * 7

  return (
    <div className={`relative ${isMobile ? "w-36 h-52" : "w-64 h-[460px]"}`}>
      {/* Ambient glow halo */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none transition-all duration-700"
        style={{
          background: `radial-gradient(ellipse at center, rgba(220,38,38,${glowOpacity}) 0%, transparent 68%)`,
          filter: `blur(${glowBlur}px)`,
        }}
      />

      <div className="absolute inset-0 flex items-center justify-center">
        <RocketSVG
          ref={rocketRef}
          className={`relative z-10 drop-shadow-[0_0_18px_rgba(220,38,38,0.45)] ${
            isMobile ? "w-28 h-44" : "w-52 h-[400px]"
          }`}
        />
      </div>
    </div>
  )
}
