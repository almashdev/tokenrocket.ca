import Link from "next/link"
import type { Service } from "@/lib/site-types"
import { Rocket, Users, Megaphone, Trophy, Target, TrendingUp } from "lucide-react"
import { HomeSection } from "./head"

const ICONS: Record<string, typeof Rocket> = { rocket: Rocket, users: Users, megaphone: Megaphone, trophy: Trophy, target: Target, "trending-up": TrendingUp }

export function ServicesSection({ services }: { services: Pick<Service, "slug" | "title" | "summary" | "outcome" | "icon">[] }) {
  return (
    <HomeSection id="services" kicker="Services" title="Everything You Need To" accent="Launch & Scale">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {services.map((service) => { const Icon = ICONS[service.icon] ?? Rocket; return (
          <article key={service.slug} className="rise group relative p-5 sm:p-6 rounded-xl bg-white/[0.03] border border-white/10 hover:border-red-600/40 hover:bg-white/[0.05] transition-colors">
            <Icon aria-hidden="true" className="w-7 h-7 text-red-500 mb-3" />
            <h3 className="text-lg font-sans font-bold text-white mb-2"><Link href={`/services/${service.slug}`} className="hover:text-red-400 after:absolute after:inset-0">{service.title}</Link></h3>
            <p className="text-sm text-white/70 font-mono mb-3">{service.summary}</p>
            <p className="text-sm text-red-400 font-mono">{service.outcome}</p>
          </article>) })}
      </div>
    </HomeSection>
  )
}
