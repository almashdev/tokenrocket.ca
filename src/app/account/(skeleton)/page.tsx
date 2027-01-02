import Link from "next/link"
import { ClientGuide } from "@/features/guide-me/Help"
import { Act, BOX, BTN, BTN_QUIET, H1, H2, Progress, STATUS, Said, UPDATE } from "@/features/account/ui"
import type { Home } from "@/server/mobile-views/account-build"
import { WAITING_WORDS, waitingUrl } from "@/features/account/words"
import { TodayHero } from "@almash/kit/ui/today"
import { clientCodeLine } from "@/features/discounts/words"
import { StillToPay } from "@/features/pay/StillToPay"
import { rpc } from "@/lib/db/repo"
import { longDate, money } from "@/lib/money"
import { torontoToday } from "@/lib/dates"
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
  const waiting = h.projects.flatMap((p) => p.waiting.map((w) => ({ p, w })))
  const owed = h.owed ?? [], todo = h.proposals.length + waiting.length, active = h.projects.length > 0
  const waits = [todo > 0 && `${todo} ${todo === 1 ? "thing needs" : "things need"} your answer`, owed.length > 0 && `${owed.length} ${owed.length === 1 ? "amount is" : "amounts are"} still to pay`].filter(Boolean).join(" and ")
  return (<>
    <TodayHero link={Link} eyebrow={longDate(torontoToday())} title={`Hello ${c.name.split(/\s+/)[0]}`} lead={waits ? `${waits}.` : active ? "Nothing waits for you today." : "Your projects appear here once you accept a proposal."}
      tiles={todo + owed.length > 0 || active ? [{ label: "Waiting for you", value: todo, href: todo > 0 ? "#needs" : "#projects", urgent: true }, { label: "Still to pay", value: owed.length, href: owed.length > 0 ? "#pay" : "#projects", urgent: true }, { label: "Your projects", value: h.projects.length, href: "#projects" }] : []} />
    <Said q={q} />
    {owed.length > 0 && <div id="pay" className="scroll-mt-4"><StillToPay owed={owed} named={h.projects.length > 1} /></div>}
    {todo > 0 && <section className={`${BOX} border-red-600/40 scroll-mt-4`} aria-labelledby="needs" data-testid="needs-you"><h2 id="needs" className={H2}>Waiting for you</h2>
      <ul className="today-rows font-sans text-white">
        {h.proposals.map((p) => <li key={p.number} className="today-row"><div className="today-row__main"><span className="font-semibold">{p.number} {p.project_name}</span><span className="row-more">{money(p.total_cents, p.currency)}, open until {longDate(p.expires_at)}</span></div>
          <div className="today-row__acts"><Link href={`/proposal/${p.token}`} className={BTN} data-guide="client-proposal-open">Open the proposal</Link></div></li>)}
        {waiting.map(({ p, w }, i) => <li key={i} className="today-row"><div className="today-row__main"><Link href={waitingUrl(w, p.id)} className="today-row__open">{WAITING_WORDS[w.kind] ?? "Answer"}: {w.title}</Link>{h.projects.length > 1 && <span className="row-more">{p.project_name}</span>}</div></li>)}
      </ul></section>}
    <section className={BOX} aria-labelledby="projects"><h2 id="projects" className={`${H2} scroll-mt-4`}>Your projects</h2>
      {active ? <ul className={`grid gap-3 ${h.projects.length > 1 ? "sm:grid-cols-2" : ""}`}>{h.projects.map((p) => (
        <li key={p.id} className="link-card relative space-y-2 font-sans text-sm min-w-0">
          <Link href={`/account/projects/${p.id}`} data-guide="client-project-open" className="flex items-center justify-between gap-3 min-h-11 text-white font-bold text-lg after:absolute after:inset-0"><span className="min-w-0">{p.project_name}</span><span aria-hidden="true" className="text-2xl leading-none text-red-400">›</span></Link>
          <p className="flex flex-wrap items-center gap-2 text-white/70"><span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">{STATUS[p.status] ?? p.status}</span>{p.number}</p>
          {p.milestones > 0 && <Progress done={p.done} of={p.milestones} />}
          {p.next && <p className="text-white/85">Next: <strong className="text-white">{p.next.title}</strong>{p.next.due_on ? `, ${longDate(p.next.due_on)}` : ""}</p>}
          {p.report && <p className="text-white/85">Latest results, week of {longDate(p.report.week_start)}: <Link href={`/account/projects/${p.id}/reports`} className="relative z-10 inline-flex items-center min-h-11 font-semibold underline text-red-300">open the report</Link></p>}
          {p.message && <p className="text-white/75 line-clamp-2">{p.message.author === "client" ? "You" : p.message.from ?? "The team"}: {p.message.body}</p>}
        </li>))}</ul> : <p className="font-sans text-sm text-white/70">Your projects appear here once you accept a proposal.</p>}
      {h.invoices.some((i) => !i.project_id) && <ul className="today-rows font-sans text-sm" aria-label="Your invoices">{h.invoices.filter((i) => !i.project_id).map((i) => <li key={i.id} className="today-row"><div className="today-row__main text-white/90">{i.number} {i.label}<span className="block text-xs text-white/65">{money(i.total_cents, i.currency)}, {i.status === "paid" ? "paid" : `due ${longDate(i.due_on)}`}</span></div><div className="today-row__acts"><a href={`/account/invoices/${i.id}`} data-bm="ghost" className={BTN_QUIET}>PDF</a></div></li>)}</ul>}
      {h.invoices.length > 0 && <p><a href="/account/statement" data-bm="ghost" className={BTN_QUIET}>Download my statement of account (PDF)</a></p>}
    </section>
    {(h.codes ?? []).length > 0 && <section className={BOX} aria-labelledby="codes"><h2 id="codes" className={H2}>Your discount codes</h2>
      <ul className="today-rows font-sans text-sm">{h.codes!.map((c) => <li key={c.code} className="today-row"><div className="today-row__main text-white/85"><strong className="text-white">{c.code}</strong>: {clientCodeLine(c)}</div></li>)}</ul></section>}
    <section className={BOX} aria-labelledby="latest"><h2 id="latest" className={H2}>Latest updates</h2>
      {h.updates.length ? <ul className="today-rows font-sans text-sm">{h.updates.slice(0, 5).map((u, i) => <li key={i} className="today-row"><div className="today-row__main text-white/90">{UPDATE[u.code]?.(u.vars) ?? "An update on your project."}<span className="block text-xs text-white/65 mt-0.5">{longDate(u.at)}</span></div></li>)}</ul>
        : <p className="font-sans text-sm text-white/70">Nothing yet.</p>}
      <div className="flex flex-wrap items-center gap-2"><Link href="/account/updates" data-bm="ghost" className={BTN_QUIET}>See every update</Link><ClientGuide /></div>
    </section>
  </>)
}
