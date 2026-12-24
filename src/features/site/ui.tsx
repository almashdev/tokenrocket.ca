import Link from "next/link"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { setting, type SiteData } from "@/lib/site-types"

export const Kicker = ({ children }: { children: ReactNode }) => <span className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-400 text-sm font-mono">{children}</span>
/** The site's one main button, as a link. Plain links work before and without JavaScript. */
export function CtaLink({ href, children, quiet = false, className = "" }: { href: string; children: ReactNode; quiet?: boolean; className?: string }) {
  return (
    <Button asChild size="lg" variant={quiet ? "outline" : "default"} className={`${quiet ? "border-white/25 text-white hover:bg-white/5" : "bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/25"} font-sans font-semibold h-12 px-6 text-base ${className}`}>
      <Link href={href} data-track={quiet ? undefined : "cta"} data-bm={quiet ? "ghost" : "primary"}>{children}</Link>
    </Button>
  )
}
/** The band that ends a page: one next step, and what follows it. */
export function CtaBand({ title = "Ready to plan your launch?", text = "Tell us about your project. A person reads it and replies, and you get one written proposal.", href = "/contact" }: { title?: string; text?: string; href?: string }) {
  return (
    <aside className="s-band" aria-label="Start a project">
      <div className="space-y-1"><p className="text-xl font-sans font-bold text-white">{title}</p><p className="text-sm text-white/70 font-mono leading-relaxed">{text}</p></div>
      <CtaLink href={href} className="shrink-0">Start a Project</CtaLink>
    </aside>
  )
}
/** Facts about how we deal, each one true of the build itself: the refund share is the setting the statement of work reads. */
export const trustFacts = (s: SiteData): Array<{ title: string; text: string }> => [
  { title: "One written proposal", text: "The work, the order, the milestones and the price, line by line, before you pay anything." },
  { title: "A signed statement of work", text: "You sign online. The certified copy stays in your client account." },
  { title: "Crypto to our own wallets", text: "You pay straight to TokenRocket's own wallet address. No card and no middleman." },
  { title: `${setting(s, "billing.cancel_refund_pct") || "80"} percent of the deposit back`, text: "If you cancel before work starts. The rule is written in the statement of work." }
]
export function TrustFacts({ s, className = "sm:grid-cols-2" }: { s: SiteData; className?: string }) {
  return <ul className={`grid gap-3 ${className}`}>{trustFacts(s).map((f) => <li key={f.title} className="p-4 rounded-xl bg-white/[0.03] border border-white/10"><p className="font-sans font-bold text-white">{f.title}</p><p className="mt-1 text-sm text-white/70 font-mono leading-relaxed">{f.text}</p></li>)}</ul>
}
/** What packages start from, read from Admin > Prices. Nothing shows until an Admin turns it on and a price exists. */
export function PriceFrom({ s, slug }: { s: SiteData; slug?: string }) {
  const rows = (s.price_from ?? []).filter((p) => !slug || p.slug === slug).flatMap((p) => { const v = s.services.find((x) => x.slug === p.slug); return v ? [{ ...p, title: v.title }] : [] })
  if (!rows.length) return null
  return (
    <div data-testid="price-from" className="p-4 rounded-xl bg-white/[0.03] border border-white/10 font-mono text-sm text-white/70 space-y-2">
      <p className="font-sans font-bold text-base text-white">Packages start from</p>
      <dl className="space-y-1">{rows.map((r) => <div key={r.slug} className="flex justify-between gap-4"><dt>{r.title}</dt><dd className="text-white tabular-nums">US${Math.round(r.cents / 100).toLocaleString("en-CA")}</dd></div>)}</dl>
      <p>Your proposal shows the exact price for your scope.</p>
    </div>
  )
}
