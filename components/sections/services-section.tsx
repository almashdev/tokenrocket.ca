"use client"

import { motion } from "framer-motion"
import { Rocket, Users, Megaphone, Trophy, Target, TrendingUp } from "lucide-react"

const services = [
  {
    icon: Rocket,
    title: "Token Launch Strategy",
    description: "End-to-end launch planning from tokenomics to TGE.",
    outcome: "Successful launches with strong opening momentum"
  },
  {
    icon: Users,
    title: "Community Growth",
    description: "Build engaged Discord & Telegram communities.",
    outcome: "Organic, loyal holder bases"
  },
  {
    icon: Megaphone,
    title: "KOL & Influencer Distribution",
    description: "Strategic partnerships with crypto influencers.",
    outcome: "Amplified reach across Web3"
  },
  {
    icon: Trophy,
    title: "Zealy & Galxe Campaigns",
    description: "Quest-based engagement campaigns that convert.",
    outcome: "Qualified users and active participants"
  },
  {
    icon: Target,
    title: "Crypto Marketing Campaigns",
    description: "Multi-channel marketing across crypto verticals.",
    outcome: "Sustained awareness and growth"
  },
  {
    icon: TrendingUp,
    title: "Post-Launch Retention",
    description: "Keep your community engaged after launch.",
    outcome: "Long-term holder retention"
  }
]

export function ServicesSection() {
  return (
    <section id="services" className="snap-section relative flex items-center">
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
                Services
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">
                Everything You Need To{" "}
                <span className="text-red-500">Launch & Scale</span>
              </h2>
            </div>

            {/* Services Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {services.map((service, index) => (
                <motion.article
                  key={service.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className="group p-4 sm:p-6 rounded-xl bg-white/[0.02] border border-white/5 hover:border-red-600/30 hover:bg-white/[0.04] transition-all duration-300"
                >
                  <service.icon aria-hidden="true" className="w-8 h-8 text-red-500 mb-4 group-hover:scale-110 transition-transform" />
                  <h3 className="text-lg font-sans font-bold text-white mb-2">
                    {service.title}
                  </h3>
                  <p className="text-sm text-white/50 font-mono mb-3">
                    {service.description}
                  </p>
                  <p className="text-sm text-red-500 font-mono">
                    {service.outcome}
                  </p>
                </motion.article>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
