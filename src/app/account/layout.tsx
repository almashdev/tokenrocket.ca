import type { Metadata } from "next"
import type { ReactNode } from "react"
import Link from "next/link"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { KeepPlace } from "@almash/kit/ui/keep-place"
import { AccountLinks } from "@/features/account/Nav"
import { NAV_LINK, NAV_QUIET } from "@/features/account/nav-look"
import { currentClient, readClient } from "@/server/client-session"
import { ClientTray } from "@/features/account/Files"
import { ViewBar } from "@/features/account/ViewBar"
import { currentView } from "@/server/view-as"
import { signOut } from "@/server/actions/client"

export const metadata: Metadata = { title: "Client account | TokenRocket", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

// The client portal's frame: the sign-in gate, the brand, the account menu and sign out. The gate runs here, above the
// account skeleton's Suspense boundary, so a visitor gets a real 307 to sign-in (the proxy turns away visitors with no
// client cookie before this); a redirect from inside the boundary would stream as a 200 meta refresh.
const OPEN = /^\/account\/(sign-in|verify|delete|join|viewing)(\/|$)/
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const [c, h] = await Promise.all([currentClient(), headers()])
  const path = h.get("x-pathname") ?? "/account"
  const v = await currentView()
  if (v && !c && path !== "/account/viewing") redirect("/account/viewing")
  if (!c && !OPEN.test(path)) redirect(`/account/sign-in?next=${encodeURIComponent(path)}`)
  const checks = c ? await readClient<Array<{ code: string; severity: string; message: string; fix: string }>>(c, "checks").catch(() => []) : []
  return (
    <div className="min-h-screen bg-[#020408] print:bg-white">
      {v?.live && <ViewBar v={v} />}
      <header className="border-b border-white/10 print:hidden">
        <div className="max-w-5xl mx-auto px-4 flex flex-wrap items-center gap-x-4 gap-y-1 min-h-14 py-2">
          <Link href="/" className="font-sans font-bold text-white">Token<span className="text-red-500">Rocket</span> <span className="text-white/65 font-mono text-xs">client account</span></Link>
          <div className="flex-1" />
          {c && <nav aria-label="Account" className="grid grid-cols-3 gap-2 w-full pb-1 sm:w-auto sm:flex sm:gap-1 sm:pb-0">
            <AccountLinks />
            <form action={signOut}><button disabled={!!c.view} className={`${NAV_LINK} ${NAV_QUIET} w-full`}>Sign out</button></form>
          </nav>}
        </div>
      </header>
      <main className="reads max-w-5xl mx-auto px-4 py-8 space-y-6">
        {checks.map((k) => <p key={k.code} role={k.severity === "block" ? "alert" : "status"} className={`print:hidden rounded-md border px-4 py-3 text-sm font-mono ${k.severity === "block" ? "border-red-600/40 bg-red-600/10 text-red-200" : "border-amber-500/30 bg-amber-500/10 text-amber-200"}`}>{k.message} <Link href={k.fix} className="underline">Fix it now</Link></p>)}
        {c?.view && path !== "/account/viewing" ? <fieldset disabled className="min-w-0 space-y-6 [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-60">{children}</fieldset> : children}
      </main>
      {!v && <ClientTray user={c?.id ?? null} />}
      <KeepPlace />
      <footer className="print:hidden max-w-5xl mx-auto px-4 py-6 text-xs font-mono text-white/65">Questions? Write on your project page, or reply to any email from us. <Link href="/guide" className="underline">Client guide</Link> · <Link href="/terms" className="underline">Terms</Link> · <Link href="/privacy" className="underline">Privacy</Link></footer>
    </div>)
}
