import Link from "next/link"
import { redirect } from "next/navigation"
import { BOX, BTN, BTN_QUIET, H1 } from "@/features/account/ui"
import { currentView } from "@/server/view-as"

// Where an Admin lands from a view that ended, or from a private link of the client that stays closed while they view the account (0163).
export default async function Viewing({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const [v, q] = await Promise.all([currentView(), searchParams])
  if (!v) redirect("/account/sign-in")
  const link = v.live && q.link, home = v.kind === "investor" ? "/investor" : "/account"
  return (<>
    <h1 className={H1}>{v.live ? "This link stays closed" : "This view has ended"}</h1>
    <section className={BOX}>
      <p className="font-sans text-sm text-white/80">{link ? "It is the client's own private link. It signs, pays or answers for them, so it does not open while you view their account. Staff read the same proposal, invoice or case study in the staff portal."
        : v.live ? `You are viewing the account of ${v.name}.` : "A view lasts 30 minutes, and ends when you start another one or sign out. Open the account again from Clients."}</p>
      <div className="flex flex-wrap gap-2">
        {v.live && <Link href={home} className={BTN}>Back to the account</Link>}
        <form method="post" action="/staff/view-as"><input type="hidden" name="do" value="stop" /><button data-bm="ghost" className={BTN_QUIET}>{v.live ? "Stop viewing" : "Go to Clients"}</button></form>
      </div>
    </section>
  </>)
}
