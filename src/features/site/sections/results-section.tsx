"use client"

import { motion, useInView } from "framer-motion"
import { useRef, useEffect, useState } from "react"

const stats = [
  { value: 10000000, suffix: "+", label: "Community Members" },
  { value: 150000, suffix: "+", label: "Users Acquired" },
  { value: 250, suffix: "+", label: "Launches Executed" },
  { value: 20, suffix: "+", label: "Team Members" },
]

function AnimatedNumber({ value, suffix, inView }: { value: number; suffix: string; inView: boolean }) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    if (!inView) return

    const duration = 2000
    const steps = 60
    const increment = value / steps
    let current = 0
    
    const timer = setInterval(() => {
      current += increment
      if (current >= value) {
        setDisplayValue(value)
        clearInterval(timer)
      } else {
        setDisplayValue(Math.floor(current))
      }
    }, duration / steps)

    return () => clearInterval(timer)
  }, [inView, value])

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(0) + "m"
    if (num >= 1000) return (num / 1000).toFixed(0) + "k"
    return num.toString()
  }

  return (
    <span>
      {formatNumber(displayValue)}{suffix}
    </span>
  )
}

export function ResultsSection() {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: "-100px" })

  return (
    <section id="results" className="snap-section relative flex items-center">
      <div className="w-full lg:ml-[35%] lg:w-[65%] min-h-screen flex items-center">
        <div className="w-full max-w-4xl mx-auto px-6 lg:px-12 py-20" ref={ref}>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="space-y-12"
          >
            {/* Header */}
            <div className="space-y-4">
              <span className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-500 text-sm font-mono">
                Results
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">
                Proven Execution.{" "}
                <span className="text-red-500">Real Outcomes.</span>
              </h2>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {stats.map((stat, index) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className="p-3 sm:p-6 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center justify-center gap-1 sm:gap-2"
                >
                  <div className="text-2xl sm:text-3xl lg:text-4xl font-sans font-extrabold text-red-500 leading-none tabular-nums">
                    <AnimatedNumber value={stat.value} suffix={stat.suffix} inView={isInView} />
                  </div>
                  <p className="text-xs sm:text-sm text-white/50 font-mono leading-tight text-center">
                    {stat.label}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
