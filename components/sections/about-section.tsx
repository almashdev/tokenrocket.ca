"use client"

import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"

export function AboutSection() {
  const scrollToSection = (id: string) => {
    const element = document.getElementById(id)
    if (element) {
      element.scrollIntoView({ behavior: "smooth" })
    }
  }

  return (
    <section id="about" className="snap-section relative flex items-center">
      <div className="w-full lg:ml-[35%] lg:w-[65%] min-h-screen flex items-center">
        <div className="w-full max-w-3xl mx-auto px-6 lg:px-12 py-20">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="space-y-8"
          >
            {/* Header */}
            <div className="space-y-4">
              <span className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-500 text-sm font-mono">
                About
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">
                Built for the{" "}
                <span className="text-red-500">Crypto-Native World</span>
              </h2>
            </div>

            {/* Content */}
            <div className="space-y-6 text-white/60 font-mono leading-relaxed">
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 }}
              >
                TokenRocket was founded by a team of crypto-native marketers, community builders, 
                and growth strategists who have been in the trenches since 2017. We{"'"}ve seen 
                bull runs and bear markets, rug pulls and moonshots.
              </motion.p>
              
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 }}
              >
                We know what works because we{"'"}ve done it ourselves. Our approach combines 
                deep Web3 expertise with battle-tested growth frameworks that actually move 
                the needle. No vanity metrics. No empty promises.
              </motion.p>
              
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 }}
              >
                Whether you{"'"}re launching a new token, building a DeFi protocol, or scaling 
                an NFT project, we bring the same intensity and attention to detail that 
                we{"'"}d want for our own launches.
              </motion.p>
            </div>

            {/* CTA */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
              className="pt-4"
            >
              <Button
                size="lg"
                onClick={() => scrollToSection("contact")}
                className="bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white font-sans font-semibold px-6 py-4 text-base sm:px-8 sm:py-6 sm:text-lg shadow-lg shadow-red-600/25"
              >
                Work With Us
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
