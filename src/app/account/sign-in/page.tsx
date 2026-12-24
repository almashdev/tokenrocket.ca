import Link from "next/link"
import { redirect } from "next/navigation"
import { SignInForm } from "@/features/account/SignInForm"
import { BOX, H1 } from "@/features/account/ui"
import { currentClient } from "@/server/client-session"

export default async function ClientSignIn({ searchParams }: { searchParams: Promise<{ expired?: string; out?: string; deleted?: string; next?: string }> }) {
  if (await currentClient()) redirect("/account")
  const q = await searchParams
  return (<>
    <h1 className={H1}>Sign in to your client account</h1>
    {q.expired && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">That link was used already or ran out. Ask for a new one below.</p>}
    {q.out && <p role="status" className="text-sm font-mono text-white/70">You are signed out.</p>}
    {q.deleted && <p role="status" className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-mono text-emerald-200">Your account is deleted and you are signed out everywhere. We sent a confirmation by email.</p>}
    <section className={BOX}>
      <p className="font-mono text-white/80 text-sm">Enter the email address your proposal was sent to. We email you a link that signs you in: no password to remember.</p>
      <SignInForm next={q.next} />
    </section>
    <p className="font-mono text-white/60 text-sm">No account yet? Your account opens when you accept a proposal. <Link href="/contact" className="underline text-red-400">Start a project</Link>.</p>
  </>)
}
