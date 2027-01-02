import Link from "next/link"
import { notFound } from "next/navigation"
import { Card, Facts, Notice, when } from "@/features/portal/ui"
import { BTN, BTN_QUIET, INPUT } from "@/features/portal/look"
import { after, moving, NOT_SAME, sideLines, SUGGEST, SURE, joinUrl, type Join, type Side } from "@/features/clients/join"
import { joinClients } from "@/server/actions/staff"
import { DbError } from "@/lib/db/repo"
import { door } from "@/server/staff-session"

export const metadata = { title: "Join two accounts" }
// Two accounts of one person become one (0165). First which account, then what moves, then the press. Nothing happens by itself.
export default async function JoinAccounts({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ with?: string; q?: string; error?: string; done?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]), top = (<><p className="text-sm font-mono text-white/65"><Link href="/admin/clients" className="underline">Clients</Link></p>
    <h1 className="text-2xl font-sans font-extrabold text-white">Join two accounts</h1><Notice q={q} /></>)
  const j = await door<Join>("admin_read", "client_join", { keep: id, drop: q.with, email: q.q }).catch((e: unknown) => { if (e instanceof DbError) notFound(); throw e })
  const d = j.drop && !j.block ? { ...j, drop: j.drop } : null, moves = d ? moving(j.moves ?? {}) : []
  const side = (title: string, s: Side) => <Card title={title}><p className="font-sans font-semibold text-white">{s.name}</p><Facts rows={sideLines(s, when)} /></Card>
  return (<>{top}
    <p className="text-sm font-mono text-white/80">For a client who has two accounts with two email addresses.</p>
    {d ? <div className="grid gap-6 lg:grid-cols-2">{side("This account stays", d.keep)}{side("This one joins it", d.drop)}</div> : side("This account stays", j.keep)}
    {d ? <Card title="What happens">
      <p className="text-sm font-mono text-white/80" data-testid="join-moves">{moves.length ? `Moves over: ${moves.join(", ")}.` : "The second account is empty: nothing has to move."}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm font-mono text-white/80">{after(d).map((x) => <li key={x}>{x}</li>)}</ul>
      {!d.same_name && <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm font-mono text-amber-100">{NOT_SAME}</p>}
      <form action={joinClients} className="space-y-3"><input type="hidden" name="keep" value={d.keep.id} /><input type="hidden" name="drop" value={d.drop.id} /><input type="hidden" name="seen" value={d.seen} />
        <label className="flex min-h-11 items-center gap-3 text-sm font-mono text-white"><input type="checkbox" name="sure" value="true" required className="h-5 w-5 accent-red-600" />{SURE}</label>
        <div className="flex flex-wrap gap-2"><button data-bm="primary" className={BTN}>Join the accounts</button><Link href={joinUrl(d.drop.id, d.keep.id)} className={BTN_QUIET}>Keep the other one</Link></div></form>
    </Card> : <Card title="Which account joins it?">
      {j.block && <p role="alert" className="text-sm font-mono text-red-200" data-testid="join-block">{j.block}</p>}
      {j.twin && <p className="text-sm font-mono text-white/80">{SUGGEST} <Link href={joinUrl(j.keep.id, j.twin.id)} className="inline-flex min-h-11 items-center underline break-all">{j.twin.name}, {j.twin.email}</Link></p>}
      <form className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 basis-60 text-sm font-mono text-white/70">Email address of the other account<input type="email" name="q" required defaultValue={q.q} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Find it</button></form>
    </Card>}
  </>)
}
