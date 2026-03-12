"use client"

import { useEffect, useRef } from "react"
import { gsap } from "gsap"
import { RocketSVG } from "./rocket-svg"

interface RocketControllerProps {
  currentSection: number
  isMobile?: boolean
}

export function RocketController({ currentSection, isMobile = false }: RocketControllerProps) {
  const rocketRef = useRef<SVGSVGElement>(null)
  const prevSectionRef = useRef(0)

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

    // Reset all parts first
    gsap.set(Object.values(parts), { 
      opacity: 1, 
      x: 0, 
      y: 0, 
      rotation: 0,
      scale: 1 
    })

    const tl = gsap.timeline()

    // Section 0: Hero - Rocket fully assembled, gentle hover
    if (currentSection === 0) {
      gsap.to(rocket, {
        y: -10,
        duration: 2,
        ease: "power1.inOut",
        yoyo: true,
        repeat: -1
      })
      gsap.to(parts.flame, {
        scaleY: 1.1,
        duration: 0.3,
        ease: "power1.inOut",
        yoyo: true,
        repeat: -1
      })
    }

    // Section 1: Services - Fins fly off
    if (currentSection >= 1) {
      tl.to(parts.rightFin, {
        x: 150,
        y: -50,
        rotation: 45,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      }, 0)
      tl.to(parts.leftFin, {
        x: -150,
        y: -30,
        rotation: -60,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      }, 0.1)
    }

    // Section 2: Process - Body panels detach
    if (currentSection >= 2) {
      tl.to(parts.bodyLower, {
        x: -100,
        y: 50,
        rotation: -25,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      }, 0.2)
    }

    // Section 3: Results - Upper body flies off
    if (currentSection >= 3) {
      tl.to(parts.bodyUpper, {
        x: 120,
        y: -80,
        rotation: 35,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      }, 0.3)
    }

    // Section 4: About - Nose cone detaches
    if (currentSection >= 4) {
      tl.to(parts.noseCone, {
        y: -200,
        rotation: 15,
        opacity: 0,
        duration: 1,
        ease: "power2.out"
      }, 0.4)
      tl.to(parts.engineNozzle, {
        y: 100,
        opacity: 0,
        duration: 0.8,
        ease: "power2.out"
      }, 0.5)
    }

    // Section 5: Contact - Only glowing engine core remains
    if (currentSection >= 5) {
      tl.to(parts.flame, {
        scaleY: 2,
        scaleX: 1.5,
        duration: 0.5,
        ease: "power2.out"
      }, 0.6)
      
      // Intensify glow
      gsap.to(parts.engineCore, {
        filter: "drop-shadow(0 0 30px rgba(220, 38, 38, 1))",
        duration: 1,
        ease: "power2.out"
      })
    }

    prevSectionRef.current = currentSection

    return () => {
      gsap.killTweensOf(rocket)
      gsap.killTweensOf(Object.values(parts))
    }
  }, [currentSection])

  return (
    <div className={`relative ${isMobile ? 'w-32 h-48' : 'w-64 h-96'}`}>
      <div className="absolute inset-0 flex items-center justify-center">
        {/* Glow halo that intensifies */}
        <div 
          className="absolute rounded-full transition-all duration-1000"
          style={{
            width: isMobile ? '120px' : '240px',
            height: isMobile ? '180px' : '360px',
            background: `radial-gradient(ellipse at center, rgba(220, 38, 38, ${0.1 + currentSection * 0.08}) 0%, transparent 70%)`,
            filter: `blur(${20 + currentSection * 5}px)`
          }}
        />
        <RocketSVG 
          ref={rocketRef}
          className={`relative z-10 ${isMobile ? 'w-24 h-36' : 'w-48 h-72'}`}
        />
      </div>
    </div>
  )
}
