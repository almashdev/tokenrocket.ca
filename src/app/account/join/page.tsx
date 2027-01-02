import Link from "next/link"
import { BOX, BTN, H1 } from "@/features/account/ui"
import { JOINED, JOIN_ASK } from "@/features/account/words"
import { joinConfirm } from "@/server/actions/client"

// The link we send to the second address when two accounts were joined (0163). The button confirms the address; a mail scanner that opens the link does not.
export default async function JoinAddress({ searchParams }: { searchParams: Promise<{ t?: string; error?: string; done?: string }> }) {
  const q = await searchParams
  return (<>
    <h1 className={H1}>{q.done ? "Address confirmed" : "Use this address too"}</h1>
    {q.error && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>}
    <section className={BOX}>
      <p className="font-mono text-white/80 text-sm">{q.done ? JOINED : JOIN_ASK}</p>
      {q.done ? <Link href="/account/sign-in" className={BTN}>Sign in</Link> : <form action={joinConfirm}><input type="hidden" name="t" value={q.t ?? ""} /><button data-bm="primary" className={BTN}>Confirm this address</button></form>}
    </section>
  </>)
}
