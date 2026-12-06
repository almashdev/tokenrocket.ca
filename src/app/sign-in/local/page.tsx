import type { Metadata } from "next"

export const metadata: Metadata = { title: "Local admin sign-in | TokenRocket", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"
const PROBLEM: Record<string, string> = { off: "Local admin sign-in is switched off.", wrong: "The password or code is not right.", rate: "Too many tries. Wait 15 minutes.", setup: "Sign-in is not set up on this server yet." }
// Break-glass: for the owner, only while the hub cannot be reached. Every use is recorded.
export default async function LocalSignIn({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const q = await searchParams
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <form method="post" action="/api/local-sign-in" className="w-full max-w-sm space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-6">
        <h1 className="text-2xl font-sans font-extrabold text-white">Local admin sign-in</h1>
        <p className="text-sm font-mono text-white/60">For emergencies while the hub is unreachable. Every use is recorded in the audit log.</p>
        {q.problem && <p role="alert" className="text-sm font-mono text-red-300">{PROBLEM[q.problem] ?? "Sign-in did not work."}</p>}
        <label className="block text-sm font-mono text-white/80 space-y-1"><span>Password</span><input name="password" type="password" autoComplete="current-password" required className="min-h-11 px-3 rounded-md bg-white/5 border border-white/15 text-white w-full" /></label>
        <label className="block text-sm font-mono text-white/80 space-y-1"><span>6-digit code</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required className="min-h-11 px-3 rounded-md bg-white/5 border border-white/15 text-white w-full" /></label>
        <button data-bm="primary" className="w-full min-h-11 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Sign in</button>
      </form>
    </main>)
}
