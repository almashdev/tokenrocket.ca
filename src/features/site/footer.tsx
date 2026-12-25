import Image from "next/image"
import Link from "next/link"
import { TOOLS, toolPath } from "@/features/tools/plan"

type L = [string, string]
const FIXED: Array<{ title: string; links: L[] }> = [
  { title: "Learn", links: [["Playbooks", "/playbooks"], ["Compare", "/compare"], ["Crypto by coin", "/crypto"], ["Places", "/in"], ["Notes", "/notes"]] },
  { title: "Company", links: [["About", "/about"], ["How we work", "/how-we-work"], ["Careers", "/careers"]] },
  { title: "Clients", links: [["Start a project", "/contact"], ["Client sign-in", "/account"], ["Client guide", "/guide"], ["FAQ", "/faq"]] },
  { title: "Legal", links: [["Cancellation policy", "/cancellation-policy"], ["Privacy Policy", "/privacy"], ["Terms of Use", "/terms"]] }
]
export function Footer({ telegram, note, legalName, services, work }: { telegram: string | null; note: string; legalName: string; services: Array<{ slug: string; title: string }>; work: L[] }) {
  const groups = [{ title: "Services", links: services.map((s): L => [s.title, `/services/${s.slug}`]) }, { title: "Free tools", links: TOOLS.map((t): L => [t.name, toolPath(t.slug)]) }, ...FIXED.map((g) => (g.title === "Company" ? { ...g, links: [...g.links, ...work] } : g))]
  return (
    <footer className="site-chrome relative z-20 border-t border-red-600/30 bg-[#020408] [overflow-wrap:anywhere]">
      <div className="s-wide py-10 space-y-8">
        <nav aria-label="Footer" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,7rem),1fr))] sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-8 font-mono text-sm">
          {groups.map((g) => (
            <div key={g.title} className="min-w-0"><p className="font-sans font-bold text-white mb-2">{g.title}</p>
              <ul>{g.links.map(([label, href]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-white/70 hover:text-red-400">{label}</Link></li>)}
                {g.title === "Company" && telegram && <li><a href={telegram} target="_blank" rel="noopener noreferrer" className="inline-block py-1.5 text-white/70 hover:text-red-400">Telegram</a></li>}</ul></div>))}
        </nav>
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row sm:items-center gap-x-8 gap-y-4">
          <Image src="/images/logo-tr-320.png" alt="TokenRocket" width={320} height={186} className="h-9 w-auto self-start sm:self-center brightness-0 invert" />
          <div className="space-y-1">{note && <p className="text-xs text-white/60 font-mono leading-relaxed max-w-4xl">{note}</p>}
            <p className="text-xs text-white/60 font-mono">&copy; {new Date().getFullYear()} {legalName || "TokenRocket"}. All rights reserved.</p></div>
        </div>
      </div>
    </footer>
  )
}
