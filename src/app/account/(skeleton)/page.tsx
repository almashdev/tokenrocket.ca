import Link from "next/link"
import { ClientGuide } from "@/features/guide-me/Help"
import { Act, BOX, BTN, H1, H2, Progress, STATUS, Said, UPDATE } from "@/features/account/ui"
import type { Home } from "@/server/mobile-views/account-build"
import { WAITING_WORDS, waitingUrl } from "@/features/account/words"
import { PayButton } from "@/features/pay/PayButton"
import { rpc } from "@/lib/db/repo"
import { longDate, money } from "@/lib/money"
import { requireClient } from "@/server/client-session"

export default async function AccountHome({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const c = await requireClient("/account")
  const q = await searchParams
  if (!c.terms_ok) return (<>
    <h1 className={H1}>Our terms have changed</h1>
    <Said q={q} />
    <section className={BOX}>
      <p className="font-mono text-white/80 text-sm">We updated the TokenRocket terms (version {c.terms_version}). Read them, then accept them to open your account. Your signed statements of work stay as they were signed.</p>
      <p><Link href="/terms" className="underline text-red-400 font-mono text-sm">Read the terms</Link></p>
      <Act kind="terms" back="/account"><button data-bm="primary" className={BTN}>I accept the updated terms</button></Act>
    </section>
  </>)
  const h = await rpc<Home>("client_home", { p_client: c.id })
  // the deposit of a project that is not signed yet is paid from its proposal page, after signing
  const waiting = h.projects.flatMap((p) => p.waiting.map((w) => ({ p, w })))
  const unsigned = new Set(waiting.filter((x) => x.w.kind === "sign").map((x) => x.p.id))
  const open = h.invoices.filter((i) => i.status === "open" && !unsigned.has(i.project_id))
  const todo = h.proposals.length + waiting.length + open.length
  return (<>
    <h1 className={H1}>Hello {c.name.split(/\s+/)[0]}</h1>
    <Said q={q} />
    {todo > 0 ? <section className={`${BOX} border-red-600/40`} aria-labelledby="needs" data-testid="needs-you"><h2 id="needs" className={H2}>Waiting for you</h2>
      <ul className="space-y-4 font-mono text-sm">
        {h.proposals.map((p) => <li key={p.number} className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-white">{p.number} {p.project_name}: {money(p.total_cents, p.currency)}, open until {longDate(p.expires_at)}</span>
          <Link href={`/proposal/${p.token}`} className="inline-flex items-center min-h-11 underline text-red-400" data-guide="client-proposal-open">Open the proposal</Link></li>)}
        {waiting.map(({ p, w }, i) => <li key={i}><Link href={waitingUrl(w, p.id)} className="inline-flex items-center min-h-11 underline text-red-400">{WAITING_WORDS[w.kind] ?? "Answer"}: {w.title}</Link>{h.projects.length > 1 && <span className="text-white/60"> · {p.project_name}</span>}</li>)}
        {open.map((i) => <li key={i.id} className="space-y-2"><p className="text-white">{i.number} {i.label}: {money(i.total_cents - i.paid_cents, i.currency)}, due {longDate(i.due_on)}{i.overdue && <span className="text-red-300"> (overdue)</span>}</p>
          <PayButton invoiceId={i.id} label={`Pay ${money(i.total_cents - i.paid_cents, i.currency)}`} /></li>)}
      </ul></section>
      : h.projects.length > 0 && <p role="status" className="font-mono text-sm text-emerald-200">Nothing waits for you today.</p>}
    <section className={BOX} aria-labelledby="projects"><h2 id="projects" className={H2}>Your projects</h2>
      {h.projects.length ? <ul className="grid gap-3 sm:grid-cols-2">{h.projects.map((p) => (
        <li key={p.id} className="rounded-lg border border-white/10 p-4 space-y-2 font-mono text-sm min-w-0">
          <Link href={`/account/projects/${p.id}`} data-guide="client-project-open" className="inline-flex items-center min-h-11 text-white font-sans font-bold text-lg underline-offset-4 hover:underline">{p.project_name}</Link>
          <p className="text-white/60">{p.number} · {STATUS[p.status] ?? p.status}</p>
          {p.milestones > 0 && <Progress done={p.done} of={p.milestones} />}
          {p.next && <p className="text-white/80">Next: {p.next.title}{p.next.due_on ? `, ${longDate(p.next.due_on)}` : ""}</p>}
          {p.report && <p className="text-white/80">Latest results, week of {longDate(p.report.week_start)}: <Link href={`/account/projects/${p.id}/reports`} className="underline text-red-400">open the report</Link></p>}
          {p.message && <p className="text-white/70 line-clamp-2">{p.message.author === "client" ? "You" : p.message.from ?? "The team"}: {p.message.body}</p>}
        </li>))}</ul> : <p className="font-mono text-sm text-white/60">Your projects appear here once you accept a proposal.</p>}
      {h.invoices.length > 0 && <p className="font-mono text-sm"><a href="/account/statement" className="underline text-red-400">Download my statement of account (PDF)</a></p>}
    </section>
    <section className={BOX} aria-labelledby="latest"><h2 id="latest" className={H2}>Latest updates</h2>
      {h.updates.length ? <ul className="space-y-1 font-mono text-sm">{h.updates.slice(0, 5).map((u, i) => <li key={i} className="text-white/80"><span className="text-white/50">{longDate(u.at)}:</span> {UPDATE[u.code]?.(u.vars) ?? "An update on your project."}</li>)}</ul>
        : <p className="font-mono text-sm text-white/60">Nothing yet.</p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2"><Link href="/account/updates" className="inline-flex items-center min-h-11 underline text-red-400 font-mono text-sm">See every update</Link><ClientGuide /></div>
    </section>
  </>)
}
