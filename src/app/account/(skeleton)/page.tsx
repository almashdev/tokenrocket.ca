import Link from "next/link"
import { ClientGuide } from "@/features/guide-me/Help"
import { Act, BOX, BTN, H1, H2, STATUS, Said, UPDATE } from "@/features/account/ui"
import { PayButton } from "@/features/pay/PayButton"
import { rpc } from "@/lib/db/repo"
import { longDate, money } from "@/lib/money"
import { requireClient } from "@/server/client-session"

interface Home {
  projects: Array<{ id: string; number: string; project_name: string; status: string; currency: string; next: { title: string; due_on: string | null; status: string } | null; open_cents: number; to_answer: number }>
  proposals: Array<{ number: string; project_name: string; expires_at: string; token: string; total_cents: number; currency: string }>
  invoices: Array<{ id: string; number: string; label: string; status: string; total_cents: number; paid_cents: number; currency: string; due_on: string; project_id: string; overdue: boolean }>
  updates: Array<{ code: string; at: string; vars: Record<string, unknown> }>
}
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
  const open = h.invoices.filter((i) => i.status === "open")
  return (<>
    <h1 className={H1}>Hello {c.name.split(/\s+/)[0]}</h1>
    <Said q={q} />
    {h.proposals.length > 0 && <section className={BOX} aria-labelledby="props"><h2 id="props" className={H2}>Proposals waiting for you</h2>
      <ul className="space-y-2 font-mono text-sm">{h.proposals.map((p) => <li key={p.number} className="flex flex-wrap items-center gap-3"><span className="text-white">{p.number} {p.project_name}: {money(p.total_cents, p.currency)}, open until {longDate(p.expires_at)}</span>
        <Link href={`/proposal/${p.token}`} className="underline text-red-400" data-guide="client-proposal-open">Open the proposal</Link></li>)}</ul></section>}
    <section className={BOX} aria-labelledby="projects"><h2 id="projects" className={H2}>Your projects</h2>
      {h.projects.length ? <ul className="grid gap-3 sm:grid-cols-2">{h.projects.map((p) => (
        <li key={p.id} className="rounded-lg border border-white/10 p-4 space-y-1 font-mono text-sm">
          <Link href={`/account/projects/${p.id}`} data-guide="client-project-open" className="text-white font-sans font-bold text-lg underline-offset-4 hover:underline">{p.project_name}</Link>
          <p className="text-white/60">{p.number} . {STATUS[p.status] ?? p.status}</p>
          {p.next && <p className="text-white/80">Next: {p.next.title}{p.next.due_on ? `, ${longDate(p.next.due_on)}` : ""}</p>}
          {p.to_answer > 0 && <p className="text-amber-300">{p.to_answer} waiting for your answer</p>}
          {p.open_cents > 0 && <p className="text-white/80">Due: {money(p.open_cents, p.currency)}</p>}
        </li>))}</ul> : <p className="font-mono text-sm text-white/60">Your projects appear here once you accept a proposal.</p>}
    </section>
    {open.length > 0 && <section className={BOX} aria-labelledby="due"><h2 id="due" className={H2}>Invoices to pay</h2>
      <ul className="space-y-4">{open.map((i) => <li key={i.id} className="space-y-2 font-mono text-sm"><p className="text-white">{i.number} {i.label}: {money(i.total_cents - i.paid_cents, i.currency)}, due {longDate(i.due_on)}{i.overdue && <span className="text-red-300"> (overdue)</span>}</p>
        <PayButton invoiceId={i.id} label={`Pay ${money(i.total_cents - i.paid_cents, i.currency)}`} /></li>)}</ul></section>}
    <section className={BOX} aria-labelledby="latest"><h2 id="latest" className={H2}>Latest updates</h2>
      {h.updates.length ? <ul className="space-y-1 font-mono text-sm">{h.updates.slice(0, 5).map((u, i) => <li key={i} className="text-white/80"><span className="text-white/50">{longDate(u.at)}:</span> {UPDATE[u.code]?.(u.vars) ?? "An update on your project."}</li>)}</ul>
        : <p className="font-mono text-sm text-white/60">Nothing yet.</p>}
      <Link href="/account/updates" className="underline text-red-400 font-mono text-sm">See every update</Link> <ClientGuide />
    </section>
  </>)
}
