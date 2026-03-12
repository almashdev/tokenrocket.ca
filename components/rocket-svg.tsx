"use client"

import { forwardRef } from "react"

interface RocketSVGProps {
  className?: string
}

export const RocketSVG = forwardRef<SVGSVGElement, RocketSVGProps>(
  function RocketSVG({ className }, ref) {
    return (
      <svg
        ref={ref}
        viewBox="0 0 200 400"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Definitions for gradients */}
        <defs>
          <linearGradient id="bodyGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="50%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
          <linearGradient id="metalGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#374151" />
            <stop offset="50%" stopColor="#6b7280" />
            <stop offset="100%" stopColor="#374151" />
          </linearGradient>
          <linearGradient id="flameGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="40%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* NOSE CONE - id: nose-cone */}
        <g id="nose-cone">
          <path
            d="M100 10 L130 80 L70 80 Z"
            fill="url(#bodyGradient)"
            stroke="#991b1b"
            strokeWidth="2"
          />
          {/* Window */}
          <ellipse cx="100" cy="55" rx="12" ry="15" fill="#1e3a5f" stroke="#374151" strokeWidth="2" />
          <ellipse cx="98" cy="52" rx="4" ry="5" fill="rgba(255,255,255,0.3)" />
        </g>

        {/* BODY UPPER - id: body-upper */}
        <g id="body-upper">
          <rect
            x="70"
            y="80"
            width="60"
            height="80"
            fill="url(#bodyGradient)"
            stroke="#991b1b"
            strokeWidth="2"
          />
          {/* Decorative stripe */}
          <rect x="70" y="100" width="60" height="8" fill="#991b1b" />
          <rect x="70" y="140" width="60" height="4" fill="#991b1b" />
        </g>

        {/* BODY LOWER - id: body-lower */}
        <g id="body-lower">
          <rect
            x="70"
            y="160"
            width="60"
            height="80"
            fill="url(#bodyGradient)"
            stroke="#991b1b"
            strokeWidth="2"
          />
          {/* Decorative elements */}
          <rect x="70" y="180" width="60" height="4" fill="#991b1b" />
          <rect x="70" y="220" width="60" height="8" fill="#991b1b" />
        </g>

        {/* LEFT FIN - id: left-fin */}
        <g id="left-fin">
          <path
            d="M70 200 L30 280 L50 280 L70 240 Z"
            fill="url(#bodyGradient)"
            stroke="#991b1b"
            strokeWidth="2"
          />
        </g>

        {/* RIGHT FIN - id: right-fin */}
        <g id="right-fin">
          <path
            d="M130 200 L170 280 L150 280 L130 240 Z"
            fill="url(#bodyGradient)"
            stroke="#991b1b"
            strokeWidth="2"
          />
        </g>

        {/* ENGINE NOZZLE - id: engine-nozzle */}
        <g id="engine-nozzle">
          <path
            d="M75 240 L65 290 L135 290 L125 240 Z"
            fill="url(#metalGradient)"
            stroke="#4b5563"
            strokeWidth="2"
          />
          {/* Nozzle rim */}
          <ellipse cx="100" cy="290" rx="35" ry="8" fill="#4b5563" stroke="#374151" strokeWidth="2" />
        </g>

        {/* ENGINE CORE (always visible, glows more at end) - id: engine-core */}
        <g id="engine-core" filter="url(#glow)">
          <ellipse cx="100" cy="275" rx="20" ry="10" fill="#dc2626" />
          <ellipse cx="100" cy="275" rx="12" ry="6" fill="#f97316" />
          <ellipse cx="100" cy="275" rx="6" ry="3" fill="#fbbf24" />
        </g>

        {/* FLAME - id: flame */}
        <g id="flame" className="flame">
          <path
            d="M80 290 Q75 340 100 380 Q125 340 120 290 Z"
            fill="url(#flameGradient)"
            opacity="0.9"
          />
          <path
            d="M85 290 Q82 330 100 360 Q118 330 115 290 Z"
            fill="#fbbf24"
            opacity="0.8"
          />
          <path
            d="M92 290 Q90 315 100 340 Q110 315 108 290 Z"
            fill="#fef3c7"
            opacity="0.9"
          />
        </g>
      </svg>
    )
  }
)
