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
              {/* Connecting line */}
              <div className="hidden sm:block absolute top-1/2 left-0 right-0 h-px bg-gradient-to-r from-red-600/50 via-red-600/30 to-red-600/50" style={{ top: '60px' }} />
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {steps.map((step, index) => (
                  <motion.div
                    key={step.number}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: index * 0.15 }}
                    className="relative text-center sm:text-left"
                  >
                    {/* Step number */}
                    <div className="relative z-10 w-16 h-16 mx-auto sm:mx-0 mb-4 rounded-full bg-gradient-to-br from-red-600 to-red-700 flex items-center justify-center shadow-lg shadow-red-600/30">
                      <span className="text-xl font-sans font-bold text-white">
                        {step.number}
                      </span>
                    </div>
                    
                    {/* Content */}
                    <h3 className="text-xl font-sans font-bold text-white mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-white/50 font-mono">
                      {step.description}
                    </p>

                    {/* Arrow for non-last items (desktop) */}
                    {index < steps.length - 1 && (
                      <div className="hidden lg:block absolute top-[60px] -right-3 text-red-600/50">
                        &rarr;
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
