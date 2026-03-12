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
        viewBox="0 0 200 440"
        className={className}
        xmlns="http://www.w3.org/2000/svg"
        overflow="visible"
      >
        <defs>
          <linearGradient id="bodyGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="25%" stopColor="#dc2626" />
            <stop offset="55%" stopColor="#ef4444" />
            <stop offset="80%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>

          <linearGradient id="noseConeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7f1d1d" />
            <stop offset="40%" stopColor="#ef4444" />
            <stop offset="70%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>

          <linearGradient id="metalGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1f2937" />
            <stop offset="40%" stopColor="#4b5563" />
            <stop offset="60%" stopColor="#6b7280" />
            <stop offset="100%" stopColor="#1f2937" />
          </linearGradient>

          <linearGradient id="nozzleGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#374151" />
            <stop offset="50%" stopColor="#1f2937" />
            <stop offset="100%" stopColor="#111827" />
          </linearGradient>

          <linearGradient id="flameGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="10%" stopColor="#fef3c7" />
            <stop offset="30%" stopColor="#fbbf24" />
            <stop offset="60%" stopColor="#f97316" />
            <stop offset="85%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="rgba(185,28,28,0)" />
          </linearGradient>

          <linearGradient id="finGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="50%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>

          <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="engineGlow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="6" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <radialGradient id="windowGrad" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="rgba(147,197,253,0.9)" />
            <stop offset="50%" stopColor="rgba(30,58,138,0.7)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0.95)" />
          </radialGradient>
        </defs>

        {/* ===== NOSE CONE — id: nose-cone ===== */}
        <g id="nose-cone">
          <path
            d="M100 8 C90 30 82 55 80 80 L120 80 C118 55 110 30 100 8 Z"
            fill="url(#noseConeGradient)"
            stroke="#7f1d1d"
            strokeWidth="1.5"
          />
          {/* Tip antenna */}
          <line x1="100" y1="8" x2="100" y2="2" stroke="#9ca3af" strokeWidth="2" />
          <circle cx="100" cy="2" r="2.5" fill="#dc2626" filter="url(#softGlow)" />
          {/* Highlight streak */}
          <path
            d="M100 12 C97 28 94 52 93 76"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          {/* Separation ring */}
          <rect x="80" y="76" width="40" height="5" rx="1" fill="#7f1d1d" />
        </g>

        {/* ===== BODY UPPER — id: body-upper ===== */}
        <g id="body-upper">
          <rect x="80" y="80" width="40" height="85" fill="url(#bodyGradient)" stroke="#991b1b" strokeWidth="1.5" />

          {/* Viewport window */}
          <ellipse cx="100" cy="108" rx="10" ry="12" fill="url(#windowGrad)" stroke="#374151" strokeWidth="1.5" />
          <ellipse cx="97" cy="105" rx="3.5" ry="4" fill="rgba(255,255,255,0.25)" />

          {/* Stripes */}
          <rect x="80" y="92" width="40" height="5" fill="#7f1d1d" opacity="0.8" />
          <rect x="80" y="135" width="40" height="4" fill="#7f1d1d" opacity="0.7" />

          {/* Vertical panel lines */}
          <line x1="90" y1="80" x2="90" y2="165" stroke="#7f1d1d" strokeWidth="0.7" opacity="0.5" />
          <line x1="110" y1="80" x2="110" y2="165" stroke="#7f1d1d" strokeWidth="0.7" opacity="0.5" />

          {/* RCS thrusters */}
          <rect x="77" y="148" width="5" height="8" rx="1" fill="url(#metalGradient)" />
          <rect x="118" y="148" width="5" height="8" rx="1" fill="url(#metalGradient)" />

          {/* Lower ring */}
          <rect x="80" y="161" width="40" height="5" fill="#374151" />
        </g>

        {/* ===== BODY LOWER — id: body-lower ===== */}
        <g id="body-lower">
          <rect x="80" y="165" width="40" height="100" fill="url(#bodyGradient)" stroke="#991b1b" strokeWidth="1.5" />

          {/* Branding band */}
          <rect x="80" y="180" width="40" height="22" fill="#991b1b" opacity="0.5" />
          {/* TR logo area */}
          <rect x="85" y="184" width="30" height="14" rx="2" fill="rgba(0,0,0,0.45)" />
          <path d="M90 188 L90 196 M88 188 L93 188" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M96 188 C96 188 102 189 102 192 C102 195 96 196 96 196 M96 192 L102 196" stroke="#ef4444" strokeWidth="1.5" strokeLinecap="round" fill="none" />

          {/* Panel lines */}
          <line x1="90" y1="165" x2="90" y2="265" stroke="#7f1d1d" strokeWidth="0.7" opacity="0.45" />
          <line x1="110" y1="165" x2="110" y2="265" stroke="#7f1d1d" strokeWidth="0.7" opacity="0.45" />

          {/* Mid stripe */}
          <rect x="80" y="225" width="40" height="4" fill="#7f1d1d" opacity="0.7" />

          {/* Umbilical port */}
          <rect x="116" y="210" width="6" height="12" rx="2" fill="url(#metalGradient)" />

          {/* Bottom ring */}
          <rect x="80" y="257" width="40" height="6" fill="#374151" />
        </g>

        {/* ===== LEFT FIN — id: left-fin ===== */}
        <g id="left-fin">
          <path
            d="M80 215 L38 318 L55 318 L80 258 Z"
            fill="url(#finGradient)"
            stroke="#7f1d1d"
            strokeWidth="1.5"
          />
          {/* Ribs */}
          <line x1="72" y1="230" x2="47" y2="312" stroke="#7f1d1d" strokeWidth="0.8" opacity="0.65" />
          <line x1="67" y1="242" x2="43" y2="310" stroke="#7f1d1d" strokeWidth="0.5" opacity="0.45" />
          <line x1="76" y1="258" x2="52" y2="300" stroke="#7f1d1d" strokeWidth="0.5" opacity="0.35" />
          {/* Leading edge highlight */}
          <path d="M80 215 L38 318" stroke="rgba(239,68,68,0.45)" strokeWidth="2" fill="none" />
        </g>

        {/* ===== RIGHT FIN — id: right-fin ===== */}
        <g id="right-fin">
          <path
            d="M120 215 L162 318 L145 318 L120 258 Z"
            fill="url(#finGradient)"
            stroke="#7f1d1d"
            strokeWidth="1.5"
          />
          {/* Ribs */}
          <line x1="128" y1="230" x2="153" y2="312" stroke="#7f1d1d" strokeWidth="0.8" opacity="0.65" />
          <line x1="133" y1="242" x2="157" y2="310" stroke="#7f1d1d" strokeWidth="0.5" opacity="0.45" />
          <line x1="124" y1="258" x2="148" y2="300" stroke="#7f1d1d" strokeWidth="0.5" opacity="0.35" />
          {/* Leading edge highlight */}
          <path d="M120 215 L162 318" stroke="rgba(239,68,68,0.45)" strokeWidth="2" fill="none" />
        </g>

        {/* ===== ENGINE NOZZLE — id: engine-nozzle ===== */}
        <g id="engine-nozzle">
          {/* Nozzle bell */}
          <path d="M82 263 L62 332 L138 332 L118 263 Z" fill="url(#nozzleGradient)" stroke="#4b5563" strokeWidth="1.5" />

          {/* Internal throat rings */}
          <ellipse cx="100" cy="275" rx="19" ry="4.5" fill="#1f2937" opacity="0.9" />
          <ellipse cx="100" cy="292" rx="23" ry="5" fill="#1f2937" opacity="0.85" />
          <ellipse cx="100" cy="312" rx="28" ry="5.5" fill="#111827" opacity="0.85" />

          {/* Nozzle rim */}
          <ellipse cx="100" cy="332" rx="38" ry="9" fill="#374151" stroke="#4b5563" strokeWidth="2" />

          {/* Heat tiles */}
          <rect x="88" y="267" width="6" height="5" rx="0.5" fill="rgba(0,0,0,0.4)" />
          <rect x="97" y="267" width="6" height="5" rx="0.5" fill="rgba(0,0,0,0.4)" />
          <rect x="106" y="267" width="6" height="5" rx="0.5" fill="rgba(0,0,0,0.4)" />
        </g>

        {/* ===== ENGINE CORE — id: engine-core ===== */}
        <g id="engine-core" filter="url(#engineGlow)">
          <ellipse cx="100" cy="324" rx="30" ry="9" fill="#dc2626" opacity="0.9" />
          <ellipse cx="100" cy="324" rx="20" ry="6" fill="#f97316" />
          <ellipse cx="100" cy="324" rx="12" ry="3.5" fill="#fbbf24" />
          <ellipse cx="100" cy="324" rx="6" ry="2" fill="#fef3c7" />
          <ellipse cx="100" cy="324" rx="2.5" ry="1" fill="#ffffff" />
        </g>

        {/* ===== FLAME — id: flame ===== */}
        <g id="flame" className="flame" style={{ transformOrigin: "100px 332px" }}>
          {/* Outer plume */}
          <path
            d="M72 332 Q60 390 100 425 Q140 390 128 332 Z"
            fill="url(#flameGradient)"
            opacity="0.88"
          />
          {/* Mid layer */}
          <path
            d="M78 332 Q68 382 100 412 Q132 382 122 332 Z"
            fill="#fbbf24"
            opacity="0.68"
          />
          {/* Inner bright core */}
          <path
            d="M85 332 Q78 370 100 395 Q122 370 115 332 Z"
            fill="#fef3c7"
            opacity="0.8"
          />
          {/* Hottest core */}
          <path
            d="M91 332 Q87 358 100 374 Q113 358 109 332 Z"
            fill="#ffffff"
            opacity="0.55"
          />
        </g>
      </svg>
    )
  }
)
