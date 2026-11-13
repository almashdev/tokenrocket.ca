"use client"

import { useEffect, useRef } from "react"

interface StarFieldProps {
  intensity: number
}

export function StarField({ intensity }: StarFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return
    
    const container = containerRef.current
    container.innerHTML = ""
    
    // More stars as sections progress
    const starCount = 50 + intensity * 30
    
    for (let i = 0; i < starCount; i++) {
      const star = document.createElement("div")
      star.className = "star"
      star.style.left = `${Math.random() * 100}%`
      star.style.top = `${Math.random() * 100}%`
      star.style.animationDelay = `${Math.random() * 3}s`
      star.style.opacity = `${0.3 + Math.random() * 0.7}`
      
      // Vary star sizes
      const size = Math.random() * 2 + 1
      star.style.width = `${size}px`
      star.style.height = `${size}px`
      
      container.appendChild(star)
    }
  }, [intensity])

  return (
    <div 
      ref={containerRef}
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{
        background: `linear-gradient(180deg, #020408 0%, ${intensity > 3 ? '#0a1628' : '#060918'} 100%)`
      }}
    />
  )
}
