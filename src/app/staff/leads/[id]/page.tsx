import { stop } from '@almash/kit/time';
import { Linked } from "@almash/kit/links"
import { cache, type ReactNode } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, Table, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { LeadRow, Q } from "@/features/portal/types"
import { canAnswer, canClaim, offerLine, sells, unfinished } from "@/features/portal/lead-claim"
import { currentStaff, door } from "@/server/staff-session"
import { emailLead } from "@/server/actions/staff"
import { LeadEmailBox } from "@almash/kit/ui/lead-email-box"
import "@almash/kit/ui/lead-email.css"

const UUID = /^[0-9a-f-]{36}$/
interface Lead extends LeadRow { hot?: string | null; message: string | null; timeline: string | null; launch_date: string | null; links: string | null; heard_from: string | null; referrer: string | null; utm: Record<string, string>; outcome_reason: string | null
  enquiries: Array<{ id: string; number: string; status: string; created_at: string; plan: { tool: string; title: string; lines: string[]; query: string } | null }>; notes: Array<{ id: string; body: string; at: string; author: string | null }>; visits: Array<{ at: string; kind: string; path: string }> }
const read = cache((id: string) => door<Lead | null>("staff_read", "lead", { id }))
const nameOf = (l: Lead) => l.project_name ?? (l.source === "missed_call" ? "Missed call" : l.source === "unfinished_form" ? "Unfinished form" : "Lead")
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const l = UUID.test(id) ? await read(id).catch(() => null) : null
  return { title: l ? `${nameOf(l)}, lead` : "Lead" }
}
const STATUSES = ["contacted", "qualified", "quoted", "won", "lost", "spam"]
export default async function LeadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const [l, me] = await Promise.all([read(id), currentStaff()])
  if (!l) notFound()
  const back = `/staff/leads/${id}`, seller = sells(me?.role ?? "")   // notes and visits are for Sales and Admin (0161)
  // the number shows in full only when the lead is yours, or you are an Admin (or it was shown to you); otherwise it is masked
  const number = /^\+[0-9]{8,15}$/.test(l.phone ?? "")
  const facts: Array<[string, ReactNode]> = [["Name", l.name], ["Email", l.email && !l.email.includes("*") ? <CopyText key="e" value={l.email} label="email" /> : l.email], ["Phone", l.phone], ["Telegram", l.telegram], ["Stage", l.stage], ["Budget", l.budget_band], ["Chain", l.chain], ["Launch date", l.launch_date], ["Timeline", l.timeline],
    ["Services", l.services.join(", ")], ["Links", l.links], ["Heard from", l.heard_from], ["Country", l.country], ["Form", l.form], ["Source", [l.utm?.source, l.referrer].filter(Boolean).join(" / ") || l.source], ["Why this score", l.why], ["Why now", l.hot], ["Next step", l.next_step]]
  return (<>
    <p className="text-sm font-mono"><Link href="/staff/leads" className="underline text-white/60">Leads</Link>{l.source !== "unfinished_form" && (me?.role === "admin" || (me?.role === "sales" && (!l.owner_id || l.mine))) && <Link href={`/staff/inbox?c=lead:${id}`} className="ml-4 underline text-white">Open in the inbox</Link>}</p>
    <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">{nameOf(l)}</h1><Badge tone={l.status === "won" ? "ok" : "muted"}>{l.status}</Badge><Badge tone={l.intent_level === "hot" ? "hot" : l.intent_level === "warm" ? "warm" : "muted"}>{l.intent_level} {l.intent_score}</Badge></div>
    <Notice q={await searchParams} />
    {l.source === "unfinished_form" && !["won", "lost", "spam"].includes(l.status) && <p className="text-sm font-mono text-white/80">They left their contact in a form and did not send it. Reach out once: say who you are, ask if something was unclear, and offer to finish it with them.</p>}
    {/* density-allow: one lead on one page, and most parts show only when there is something in them */}
    <Card title="Owner" action={l.owner_id ? (l.mine ? <Do name="lead_release" back={back} params={{ id }}><button data-bm="ghost" className={BTN_QUIET}>Release to the pool</button></Do> : undefined) : !canClaim(me?.role ?? "", l.status) ? undefined : <Do name="lead_claim" back={back} params={{ id }}><button data-bm="primary" className={BTN}>Claim this lead</button></Do>}>
      <p className="text-sm font-mono text-white/70">{l.owner_id ? `${l.mine ? "You" : l.owner_name}${l.claimed_at ? ` since ${stop(when(l.claimed_at))}` : "."}` : "In the open pool. Contact details show in full once the lead is yours."} {l.owner_id && l.claimed_at ? <br /> : null}{l.first_reply_at ? `First reply sent ${when(l.first_reply_at)}` : `First reply due ${when(l.reply_due_at)}`}</p>
      {l.offer && <p role="status" className="text-sm font-mono text-amber-200">{offerLine(l.offer, when)}</p>}
      {l.mine && <Do name="lead_hold" back={back} params={{ id, "minutes:int": "10" }}><button data-bm="ghost" className={BTN_QUIET}>I am with this lead: hold 10 minutes</button></Do>}
    </Card>
    <Card title="Details"><Facts rows={facts} />
      {l.message && <p className="text-sm font-mono text-white/80 whitespace-pre-wrap border-t border-white/10 pt-3">{l.message}</p>}</Card>
    {l.email && (l.mine || me?.role === "admin") && <Card title="Email"><LeadEmailBox to={l.email} send={emailLead.bind(null, l.id)} /></Card>}
    {l.email && (l.mine || me?.role === "admin") && canAnswer(l) && <Card title="Answer the enquiry">
      <Do name="enquiry_answer" back={back} params={{ id, do: "ask" }} className="space-y-2"><label htmlFor="ask" className="block text-sm font-mono text-white/70">Your question: they answer it on their request page</label><textarea id="ask" name="p.body" rows={2} required minLength={10} maxLength={1000} className={INPUT} /><button data-bm="primary" className={BTN}>Ask for more details</button></Do>
      <Do name="enquiry_answer" back={back} params={{ id, do: "decline" }} className="space-y-2"><label htmlFor="decline" className="block text-sm font-mono text-white/70">Why we decline: they read this, and the lead closes</label><textarea id="decline" name="p.body" rows={2} required minLength={10} maxLength={1000} className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Decline by email</button></Do>
    </Card>}
    {l.email && (l.mine || me?.role === "admin") && unfinished(l) && <Card title="Help them finish"><Do name="lead_finish_link" back={back} params={{ id }}><button data-bm="primary" className={BTN}>Send the link to finish</button></Do></Card>}
    {sells(me?.role ?? "") && !number && l.phone && !l.phone_people && <Card title="Phone">
      {l.phone_ask_open ? <p className="text-sm font-mono text-white/70">You asked an Admin to show the number.</p>
        : <Do name="lead_phone_ask" back={back} params={{ id }}><button data-bm="ghost" className={BTN_QUIET}>Ask an Admin to show the number</button></Do>}
    </Card>}
    {l.phone && l.phone_people && <Card title="Who sees the phone">
      <p className="text-sm font-mono text-white/70">Sales see a lead&apos;s contact in full only on a lead they hold. Show the number to one person here; it is hidden again by itself when the lead goes to someone else.</p>
      {(l.phone_unlocks ?? []).map((u) => <Do key={u.staff_id} name="lead_phone_hide" admin back={back} params={{ id, to: u.staff_id }} className="flex flex-wrap items-center gap-2 text-sm font-mono text-white/80">
        <span>Shown to {u.name} since {when(u.since)}{u.by ? ` by ${u.by}` : ""}{u.reason ? `: ${u.reason}` : ""}</span><button data-bm="ghost" className={BTN_QUIET}>Hide it again</button></Do>)}
      {l.phone_people.filter((p) => !(l.phone_unlocks ?? []).some((u) => u.staff_id === p.id)).map((p) => <Do key={p.id} name="lead_phone_unlock" admin back={back} params={{ id, to: p.id }} className="flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor={`why-${p.id}`}>Reason (optional)</label><input id={`why-${p.id}`} name="p.reason" maxLength={300} placeholder="Reason (optional)" className={INPUT} /><button data-bm="primary" className={BTN}>{`Show the phone to ${p.name}`}</button></Do>)}
    </Card>}
    <Card title="Update status">
      {!l.mine && me?.role !== "admin" ? <p className="text-sm font-mono text-white/70">{canClaim(me?.role ?? "", l.status) && !l.owner_id ? "Claim this lead to change its status." : "The person who holds this lead or an Admin changes its status."}</p> : <Do name="lead_status" back={back} params={{ id }} className="flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor="status">Status</label><select id="status" name="p.status" className={INPUT} defaultValue={STATUSES.includes(l.status) ? l.status : "contacted"}>{STATUSES.map((s) => <option key={s} value={s} className="bg-gray-900">{s}</option>)}</select>
        <label className="sr-only" htmlFor="reason">Reason</label><input id="reason" name="p.reason" placeholder="Reason (needed for lost)" className={INPUT} maxLength={300} /><button data-bm="primary" className={BTN}>Save status</button>
      </Do>}</Card>
    {seller && <Card title="Notes">
      <Do name="lead_note" back={back} params={{ id }} className="space-y-2"><label className="sr-only" htmlFor="note">Note</label><textarea id="note" name="p.body" rows={3} maxLength={2000} required className={INPUT} placeholder="What was said, what happens next" /><input name="p.next_step" placeholder="Next step (optional)" aria-label="Next step" className={INPUT} maxLength={200} /><button data-bm="primary" className={BTN}>Add note</button></Do>
      {l.notes.length ? <ul className="space-y-2">{l.notes.map((n) => <li key={n.id} className="text-sm font-mono text-white/80 border-t border-white/10 pt-2"><span className="text-white/65">{when(n.at)} {n.author}</span><span className="block whitespace-pre-wrap"><Linked>{n.body}</Linked></span></li>)}</ul> : <Empty>No notes yet.</Empty>}
    </Card>}
    {l.enquiries.filter((e) => e.plan).map((e) => <Card key={e.id} title="Plan from our tools">
      <p className="text-sm font-mono text-white">{e.plan!.title} <span className="text-white/60">({e.number})</span></p>
      <ul className="space-y-1 text-sm font-mono text-white/80 list-disc pl-5">{e.plan!.lines.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <p className="text-sm font-mono"><Link href={`/tools/${e.plan!.tool}?${e.plan!.query}`} className="underline text-white">Open it in the tool</Link></p></Card>)}
    <Card title="Enquiries">{l.enquiries.length ? <Table head={["Number", "Status", "Received", "Proposal"]} rows={l.enquiries.map((e) => [e.number, e.status, when(e.created_at), <Link key="p" href={`/staff/proposals/${e.id}`} className="underline text-white">{["proposal", "won"].includes(e.status) ? "Open the proposal" : "Write the proposal"}</Link>])} /> : <Empty>No enquiry form was sent for this lead.</Empty>}</Card>
    {seller && <Card title="Visitor history">{l.visits.length ? <Table head={["When", "What", "Page"]} rows={l.visits.map((v) => [when(v.at), v.kind.replace(/_/g, " "), v.path])} /> : <Empty>No page history. The visitor chose essential cookies only.</Empty>}</Card>}
  </>)
}
