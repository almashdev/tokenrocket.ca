import { Linked } from "@almash/kit/links"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Act, BOX, BTN, BTN_QUIET, H1, H2, INPUT, Progress, STATUS, Said } from "@/features/account/ui"
import { StillToPay } from "@/features/pay/StillToPay"
import { BACK, extraLine, moneyRows, type Money, type Owed } from "@/features/pay/owed"
import { changePrice, SOW_DOCS } from "@/features/proposal/words"
import { invoiceLine } from "@/features/account/words"
import { AddFiles } from "@/features/account/Files"
import { fileFacts, filesNote, type FilesNote, type ProjectFile } from "@/features/projects/files"
import { longDate, money } from "@/lib/money"
import { readClient, requireClient } from "@/server/client-session"
import { walletReady } from "@/server/wallet"

interface P {
  id: string; number: string; project_name: string; status: string; currency: string; starts_on: string | null; signed_at: string | null; lead: string | null
  proposal: { summary: string | null; lines: Array<{ name: string; detail: string | null; qty: number; amount_cents: number }>; discount_cents: number; discount_code: string | null; subtotal_cents: number; tax_cents: number; total_cents: number; token: string | null }
  milestones: Array<{ id: string; title: string; due_on: string | null; status: string; note: string | null; needs_approval: boolean; done_at: string | null }>
  invoices: Array<{ id: string; number: string; kind: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; issued_at: string }>
  changes: Array<{ id: string; body: string; status: string; amount_cents: number | null; weeks: number | null; answer: string | null; answer_by?: string | null; asked_by: string; created_at: string }>
  messages: Array<{ author: string; from: string | null; body: string; at: string }>
  documents: Array<{ id: string; kind: string; filename: string | null; created_at: string }>
  files: ProjectFile[]; files_note: FilesNote
  report: { week_start: string; published_at: string; summary: string } | null; case_study: { status: string; token: string; title: string } | null
  owed: Owed[]; money: Money
}
const MS: Record<string, string> = { open: "Planned", review: "Waiting for your approval", done: "Done" }

// One project in the client's account: where it stands, milestones to approve, invoices to pay, documents, changes and
// messages with the team.
export default async function ClientProject({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; done?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const c = await requireClient(`/account/projects/${id}`)
  const p = /^[0-9a-f-]{36}$/.test(id) ? await readClient<P | null>(c, "project", id) : null
  if (!p) notFound()
  const back = `/account/projects/${p.id}`
  const open = !["closed", "cancelled"].includes(p.status)
  return (<>
    <p className="font-mono text-sm text-white/60"><Link href="/account" className="underline">Projects</Link> / {p.number}</p>
    <h1 className={H1}>{p.project_name}</h1>
    <p className="font-mono text-white/80">{p.number} · {STATUS[p.status] ?? p.status}{p.lead ? ` · Your lead: ${p.lead}` : ""}{p.starts_on ? ` · Started ${longDate(p.starts_on)}` : ""}</p>
    <Said q={q} />
    <StillToPay owed={p.owed} />
    {p.proposal.token && <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 font-mono text-sm text-amber-100">Next: <Link href={`/proposal/${p.proposal.token}`} className="underline">sign the statement of work and pay the deposit</Link>.</p>}

    {p.case_study?.status === "sent" && <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 font-mono text-sm text-amber-100">We wrote a case study about this project. <Link href={`/approve/${p.case_study.token}`} className="underline">Read it and answer</Link>. Nothing is published without your approval.</p>}

    {(p.report || ["deposit_paid", "live"].includes(p.status)) && <section className={BOX} aria-labelledby="res"><h2 id="res" className={H2}>Results</h2>
      {p.report ? <><p className="font-mono text-sm text-white/60">Week of {longDate(p.report.week_start)}</p><p className="font-mono text-sm text-white/80 line-clamp-3">{p.report.summary}</p>
        <Link href={`/account/projects/${p.id}/reports`} className={BTN_QUIET}>Open the results</Link></>
        : <p className="font-mono text-sm text-white/60">Your lead publishes a report each week once the work is live. It shows here and arrives by email.</p>}
    </section>}

    <section className={BOX} aria-labelledby="ms"><div className="flex flex-wrap items-center justify-between gap-2"><h2 id="ms" className={H2}>Milestones</h2>
      <span className="flex flex-wrap gap-4"><a href={`/account/projects/${p.id}/calendar`} className="underline text-red-400 font-mono text-sm">Add the dates to my calendar</a>
        {walletReady() && <a href={`/account/projects/${p.id}/wallet`} className="underline text-red-400 font-mono text-sm">Add to Apple Wallet</a>}</span></div>
      {p.milestones.length > 0 && <Progress done={p.milestones.filter((m) => m.status === "done").length} of={p.milestones.length} />}
      {p.milestones.length ? <ol className="space-y-3">{p.milestones.map((m) => (
        <li key={m.id} className="rounded-lg border border-white/10 p-3 space-y-2 font-mono text-sm">
          <p className="text-white">{m.title} <span className="text-white/60">· {MS[m.status]}{m.due_on ? ` · ${longDate(m.due_on)}` : ""}</span></p>
          {m.note && <p className="text-white/70 whitespace-pre-line"><Linked>{m.note}</Linked></p>}
          {m.status === "review" && <div className="flex flex-wrap gap-3 items-start">
            <Act kind="milestone_answer" back={back} fields={{ id: m.id, approve: "true" }}><button data-bm="primary" className={BTN}>Approve</button></Act>
            <Act kind="milestone_answer" back={back} fields={{ id: m.id, approve: "false" }} className="flex-1 min-w-60 space-y-2">
              <label className="block text-white/80" htmlFor={`chg-${m.id}`}>What should we change?</label><textarea id={`chg-${m.id}`} name="body" rows={2} className={INPUT} />
              <button data-bm="ghost" className={BTN_QUIET}>Ask for changes</button></Act></div>}
        </li>))}</ol> : <p className="font-mono text-sm text-white/60">Your lead adds the milestones and their dates here.</p>}
    </section>

    <section className={BOX} aria-labelledby="inv"><h2 id="inv" className={H2}>The money</h2>
      <dl className="divide-y divide-white/10 font-mono text-sm" data-testid="money">{moneyRows(p.money, p.owed, p.currency).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-2"><dt className="text-white/70">{k}</dt><dd className="text-white text-right whitespace-nowrap">{v}</dd></div>)}</dl>
      {p.money.back_cents > 0 && <p className="font-mono text-sm text-white/70">{BACK}</p>}
      {p.money.extras.map((x, i) => <p key={i} className="font-mono text-sm text-white/70">{extraLine(x)}</p>)}
      <h3 className="pt-2 font-sans font-bold text-white">Invoices</h3>
      {p.invoices.length ? <ul className="space-y-3">{p.invoices.map((i) => (
        <li key={i.id} className="space-y-2 font-mono text-sm"><p className="text-white">{i.number} {i.label}: {money(i.total_cents, p.currency)} · {invoiceLine(i, p.status, p.currency)} · <a href={`/account/invoices/${i.id}`} className="underline text-red-400">PDF</a></p></li>))}</ul>
        : <p className="font-mono text-sm text-white/60">No invoices yet.</p>}
    </section>

    <section className={BOX} aria-labelledby="docs"><h2 id="docs" className={H2}>Documents</h2>
      {p.documents.length ? <ul className="space-y-1 font-mono text-sm">{p.documents.map((d) => <li key={d.id}><a href={`/account/documents/${d.id}`} className="underline text-red-400">{SOW_DOCS[d.kind] ?? d.filename ?? "Document"}</a> <span className="text-white/65">{longDate(d.created_at)}</span></li>)}</ul>
        : <p className="font-mono text-sm text-white/60">{p.signed_at ? "Your certified copy is being made. It appears here in a minute." : "Your signed statement of work appears here once you sign it."}</p>}
    </section>

    <section className={BOX} aria-labelledby="files"><h2 id="files" className={H2}>Your files</h2>
      {p.files.length > 0 && <ul className="divide-y divide-white/10 font-mono text-sm" data-testid="my-files">{p.files.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-x-3 pb-2 sm:pb-0"><a href={`/account/files/${f.id}`} className="inline-flex min-h-11 items-center underline text-red-400 break-all">{f.name}</a> <span className="text-white/65">{fileFacts(f)}, {longDate(f.created_at)}</span></li>)}</ul>}
      {filesNote(p.files_note, longDate) && <p className="font-mono text-sm text-white/70">{filesNote(p.files_note, longDate)}</p>}
      {open ? <AddFiles project={p.id} already={p.files.length} /> : p.files.length === 0 && !p.files_note.gone && <p className="font-mono text-sm text-white/60">There are no files of yours on this project.</p>}
    </section>

    <section className={BOX} aria-labelledby="chg"><h2 id="chg" className={H2}>Changes to the scope</h2>
      {p.changes.map((s) => (<div key={s.id} className="rounded-lg border border-white/10 p-3 space-y-2 font-mono text-sm">
        <p className="text-white whitespace-pre-line">{s.body}</p>
        <p className="text-white/60">{s.status === "asked" ? "We are pricing it." : s.status === "quoted" ? `Priced: ${changePrice(s.amount_cents, p.currency)}${s.weeks ? `, ${s.weeks} week(s) more` : ""}.${s.answer_by ? ` Answer by ${longDate(s.answer_by)}.` : ""}` : s.status === "expired" ? "The price closed with no answer. Still want it? Write to us below." : s.status === "accepted" ? `Accepted: ${changePrice(s.amount_cents, p.currency)}.` : s.status === "declined" ? "Declined." : "Withdrawn."}</p>
        {s.answer && <p className="text-white/80">{s.answer}</p>}
        {s.status === "quoted" && <div className="flex gap-3"><Act kind="change_answer" back={back} fields={{ id: s.id, accept: "true", amount_cents: String(s.amount_cents ?? 0) }}><button data-bm="primary" className={BTN}>Accept the change</button></Act>
          <Act kind="change_answer" back={back} fields={{ id: s.id, accept: "false" }}><button data-bm="ghost" className={BTN_QUIET}>Decline</button></Act></div>}
      </div>))}
      {open && <Act kind="change" back={back} fields={{ project_id: p.id }} className="space-y-2">
        <label htmlFor="change" className="block font-mono text-sm text-white/80">Ask for a change: what should we add, drop or move?</label>
        <textarea id="change" name="body" rows={3} required className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Send the change</button></Act>}
    </section>

    <section className={BOX} aria-labelledby="msg"><h2 id="msg" className={H2}>Messages</h2>
      <Act kind="message" back={back} fields={{ project_id: p.id }} className="space-y-2">
        <label htmlFor="message" className="block font-mono text-sm text-white/80">Write to the team</label>
        <textarea id="message" name="body" rows={3} required className={INPUT} /><button data-bm="primary" className={BTN}>Send message</button></Act>
      <ol className="space-y-2 font-mono text-sm">{p.messages.map((m, i) => <li key={i} className={`rounded-lg p-3 ${m.author === "client" ? "bg-white/5" : "bg-red-600/10 border border-red-600/20"}`}>
        <p className="text-white/65 text-xs">{m.author === "client" ? "You" : m.from ?? "The team"}, {longDate(m.at)}</p><p className="text-white whitespace-pre-line"><Linked>{m.body}</Linked></p></li>)}</ol>
    </section>

    {p.case_study && p.case_study.status !== "sent" && <p className="font-mono text-sm text-white/70">You approved a case study about this project. <Link href={`/approve/${p.case_study.token}`} className="underline text-red-400">See it or withdraw it</Link>.</p>}
    <section className={BOX} aria-labelledby="scope"><h2 id="scope" className={H2}>What we agreed</h2>
      {p.proposal.summary && <p className="font-mono text-sm text-white/80 whitespace-pre-line">{p.proposal.summary}</p>}
      <ul className="space-y-1 font-mono text-sm text-white/80">{p.proposal.lines.map((l, i) => <li key={i}>{l.name}{l.qty > 1 ? ` x ${l.qty}` : ""}: {money(l.amount_cents, p.currency)}</li>)}{p.proposal.discount_code && <li>Discount, code {p.proposal.discount_code}: -{money(p.proposal.discount_cents, p.currency)}</li>}</ul>
      <p className="font-mono text-sm text-white">Total when you accepted: {money(p.proposal.total_cents, p.currency)}{p.proposal.tax_cents > 0 ? " with HST" : ""}</p>
    </section>
  </>)
}
