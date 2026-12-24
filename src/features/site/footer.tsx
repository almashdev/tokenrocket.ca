import Image from "next/image"
import Link from "next/link"

export function Footer({ telegram, note, legalName }: { telegram: string | null; note: string; legalName: string }) {
  return (
    <footer className="relative z-20 border-t border-red-600/20 bg-[#020408]">
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-red-600/50 to-transparent" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Image src="/images/logo-tr-320.png" alt="TokenRocket" width={320} height={186} className="h-8 w-auto brightness-0 invert" />
          <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-mono text-white/60">
            <Link href="/services" className="hover:text-red-500 transition-colors">Services</Link>
            <Link href="/contact" className="hover:text-red-500 transition-colors">Start a project</Link>
            <Link href="/about" className="hover:text-red-500 transition-colors">About</Link>
            <Link href="/how-we-work" className="hover:text-red-500 transition-colors">How we work</Link>
            <Link href="/faq" className="hover:text-red-500 transition-colors">FAQ</Link>
            <Link href="/guide" className="hover:text-red-500 transition-colors">Client guide</Link>
            <Link href="/playbooks" className="hover:text-red-500 transition-colors">Playbooks</Link>
            <Link href="/crypto" className="hover:text-red-500 transition-colors">Crypto by coin</Link>
            <Link href="/in" className="hover:text-red-500 transition-colors">Places</Link>
            <Link href="/account" className="hover:text-red-500 transition-colors">Client sign-in</Link>
            <Link href="/careers" className="hover:text-red-500 transition-colors">Careers</Link>
            <Link href="/cancellation-policy" className="hover:text-red-500 transition-colors">Cancellation policy</Link>
            <Link href="/privacy" className="hover:text-red-500 transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-red-500 transition-colors">Terms of Use</Link>
            <Link href="/notes" className="hover:text-red-500 transition-colors">Notes</Link>
            {telegram && <a href={telegram} target="_blank" rel="noopener noreferrer" className="hover:text-red-500 transition-colors">Telegram</a>}
          </nav>
        </div>
        {note && <p className="text-xs text-white/60 font-mono leading-relaxed max-w-4xl">{note}</p>}
        <p className="text-sm text-white/50 font-mono">&copy; {new Date().getFullYear()} {legalName || "TokenRocket"}. All rights reserved.</p>
      </div>
    </footer>
  )
}
