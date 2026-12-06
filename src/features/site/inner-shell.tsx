import Link from "next/link"
import type { ReactNode } from "react"

// The frame of every inner page: breadcrumbs, one h1, the content column. Server-rendered; no animation.
export function InnerPage({ title, kicker, crumbs, children }: { title: string; kicker?: string; crumbs: Array<[string, string?]>; children: ReactNode }) {
  return (
    <main className="relative z-10 min-h-screen pt-24 pb-20">
      <div className="max-w-4xl mx-auto px-6 lg:px-8 space-y-8 [overflow-wrap:anywhere]">
        <nav aria-label="Breadcrumb" className="text-sm font-mono text-white/50">
          <ol className="flex flex-wrap gap-x-2">
            {crumbs.map(([name, href], i) => (
              <li key={name} className="flex gap-x-2 min-w-0">{i > 0 && <span aria-hidden="true">/</span>}{href ? <Link href={href} className="hover:text-red-500 underline-offset-4 hover:underline">{name}</Link> : <span aria-current="page" className="text-white/70">{name}</span>}</li>))}
          </ol>
        </nav>
        <header className="space-y-4">
          {kicker && <span className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-500 text-sm font-mono">{kicker}</span>}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">{title}</h1>
        </header>
        {children}
      </div>
    </main>
  )
}
export const Prose = ({ children }: { children: ReactNode }) => <div className="space-y-4 text-white/70 font-mono leading-relaxed [&_h2]:text-2xl [&_h2]:font-sans [&_h2]:font-bold [&_h2]:text-white [&_h2]:pt-6 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_a]:underline [&_strong]:text-white">{children}</div>
export const JsonLd = ({ json, nonce }: { json: string; nonce?: string }) => <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: json }} />
