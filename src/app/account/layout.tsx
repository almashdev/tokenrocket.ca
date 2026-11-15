import type { Metadata } from "next"
import type { ReactNode } from "react"
import Link from "next/link"
import { currentClient } from "@/server/client-session"
import { signOut } from "@/server/actions/client"

export const metadata: Metadata = { title: "Client account | TokenRocket", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

// The client portal's frame: the brand, the account menu and sign out. Pages check the session themselves.
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const c = await currentClient()
  const link = "px-3 py-2 rounded-md text-sm font-sans font-semibold text-white/70 hover:text-white hover:bg-white/5"
  return (
    <div className="min-h-screen bg-[#020408]">
      <header className="border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center gap-x-4 gap-y-1 min-h-14 py-2">
          <Link href="/" className="font-sans font-bold text-white">Token<span className="text-red-500">Rocket</span> <span className="text-white/50 font-mono text-xs">client account</span></Link>
          <div className="flex-1" />
          {c && <nav aria-label="Account" className="flex flex-wrap gap-1">
            <Link href="/account" className={link}>Projects</Link><Link href="/account/updates" className={link}>Updates</Link><Link href="/account/profile" className={link}>Profile</Link>
            <form action={signOut}><button className={link}>Sign out</button></form>
          </nav>}
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">{children}</main>
      <footer className="max-w-5xl mx-auto px-4 py-6 text-xs font-mono text-white/50">Questions? Write on your project page, or reply to any email from us. <Link href="/guide" className="underline">Client guide</Link> . <Link href="/terms" className="underline">Terms</Link> . <Link href="/privacy" className="underline">Privacy</Link></footer>
    </div>)
}
