import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Staff sign-in | TokenRocket", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"
const PROBLEM: Record<string, string> = {
  state: "The sign-in took too long or was opened in another tab. Start again.", hub: "The sign-in service did not answer. Try again shortly.",
  two_step: "Two-step sign-in is required. Turn it on at the Almash hub, then sign in again.", role: "Your account has no role here. Ask an Admin to add you.",
  assertion: "The sign-in could not be confirmed. Start again.", setup: "Sign-in is not set up on this server yet."
}
export default async function SignIn({ searchParams }: { searchParams: Promise<{ problem?: string; ended?: string; next?: string }> }) {
  const q = await searchParams
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-white/10 bg-white/[0.02] p-6">
        <h1 className="text-2xl font-sans font-extrabold text-white">Staff sign-in</h1>
        <p className="text-sm font-mono text-white/60">Staff sign in through the Almash hub with two-step sign-in.</p>
        {q.ended && <p role="status" className="text-sm font-mono text-amber-300">Your session has ended. Sign in again.</p>}
        {q.problem && <p role="alert" className="text-sm font-mono text-red-300">{PROBLEM[q.problem] ?? "Sign-in did not work. Start again."}</p>}
        <a href={`/sso/start${q.next ? `?next=${encodeURIComponent(q.next)}` : ""}`} className="flex items-center justify-center min-h-11 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Sign in with the Almash hub</a>
        <p className="text-xs font-mono text-white/40"><Link href="/" className="underline">Back to the site</Link></p>
      </div>
    </main>)
}
