"use client"

import { motion } from "framer-motion"

const steps = [
  {
    number: "01",
    title: "Discovery",
    description: "Deep dive into your project, goals, and target audience."
  },
  {
    number: "02", 
    title: "Strategy",
    description: "Custom roadmap tailored to your launch timeline."
  },
  {
    number: "03",
    title: "Execution",
    description: "Full-stack implementation across all channels."
  },
  {
    number: "04",
    title: "Scale",
    description: "Optimize, iterate, and accelerate growth."
  }
]

export function ProcessSection() {
  return (
    <section id="process" className="snap-section relative flex items-center">
      <div className="w-full lg:ml-[35%] lg:w-[65%] min-h-screen flex items-center">
        <div className="w-full max-w-4xl mx-auto px-6 lg:px-12 py-20">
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
                How It Works
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">
                Four Steps.{" "}
                <span className="text-red-500">One Trajectory.</span>
              </h2>
            </div>

            {/* Process Steps */}
            <div className="relative">
              {/* Connecting line - horizontal on sm+, vertical on mobile */}
              <div className="hidden sm:block lg:hidden absolute left-8 top-8 bottom-8 w-px bg-gradient-to-b from-red-600/50 via-red-600/30 to-red-600/50" />
              <div className="hidden lg:block absolute left-0 right-0 h-px bg-gradient-to-r from-red-600/50 via-red-600/30 to-red-600/50" style={{ top: '32px' }} />

              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6 list-none">
                {steps.map((step, index) => (
                  <motion.li
                    key={step.number}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: index * 0.15 }}
                    className="relative flex items-start gap-4 sm:block"
                  >
                    {/* Step number */}
                    <div className="relative z-10 w-12 h-12 sm:w-16 sm:h-16 shrink-0 sm:mb-4 rounded-full bg-gradient-to-br from-red-600 to-red-700 flex items-center justify-center shadow-lg shadow-red-600/30" aria-hidden="true">
                      <span className="text-base sm:text-xl font-sans font-bold text-white">
                        {step.number}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="sm:block">
                      <h3 className="text-lg sm:text-xl font-sans font-bold text-white mb-1 sm:mb-2">
                        {step.title}
                      </h3>
                      <p className="text-sm text-white/50 font-mono">
                        {step.description}
                      </p>
                    </div>

                    {/* Arrow for non-last items (desktop) */}
                    {index < steps.length - 1 && (
                      <div className="hidden lg:block absolute top-[26px] -right-3 text-red-600/50" aria-hidden="true">
                        &rarr;
                      </div>
                    )}
                  </motion.li>
                ))}
              </ol>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
