import Link from "next/link"
import { notFound } from "next/navigation"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import { PhoneButtons } from "@/features/phone/buttons"
import { e164 } from "@/features/phone/quo-links"
import type { LeadRow, Q } from "@/features/portal/types"
import { setting, site } from "@/lib/site"
import { sendLeadText } from "@/server/actions/text"
import { door } from "@/server/staff-session"
import { callLead } from "@/server/actions/staff"

interface Lead extends LeadRow { message: string | null; timeline: string | null; launch_date: string | null; links: string | null; heard_from: string | null; referrer: string | null; utm: Record<string, string>; outcome_reason: string | null
  enquiries: Array<{ id: string; number: string; status: string; created_at: string }>; notes: Array<{ id: string; body: string; at: string; author: string | null }>; visits: Array<{ at: string; kind: string; path: string }> }
const STATUSES = ["contacted", "qualified", "quoted", "won", "lost", "spam"]
export default async function LeadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const l = await door<Lead | null>("staff_read", "lead", { id })
  if (!l) notFound()
  const back = `/staff/leads/${id}`
  // the number is callable only when it shows in full (the lead is yours, or you are an Admin)
  const number = e164(l.phone)
  const [shared, pn] = number ? await Promise.all([site().then((x) => e164(setting(x, "phone.shared_number"))), door<{ rows: Array<{ id: string; body: string; at: string; author: string | null; from_call: boolean }> }>("staff_read", "phone_notes", { id })]) : [null, { rows: [] }]
  const facts: Array<[string, string | null | undefined]> = [["Name", l.name], ["Email", l.email], ["Phone", l.phone], ["Telegram", l.telegram], ["Stage", l.stage], ["Budget", l.budget_band], ["Chain", l.chain], ["Launch date", l.launch_date], ["Timeline", l.timeline],
    ["Services", l.services.join(", ")], ["Links", l.links], ["Heard from", l.heard_from], ["Country", l.country], ["Form", l.form], ["Source", [l.utm?.source, l.referrer].filter(Boolean).join(" / ") || l.source], ["Next step", l.next_step]]
  return (<>
    <p className="text-sm font-mono"><Link href="/staff/leads" className="underline text-white/60">Leads</Link></p>
    <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">{l.project_name ?? (l.source === "missed_call" ? "Missed call" : "Lead")}</h1><Badge tone={l.status === "won" ? "ok" : "muted"}>{l.status}</Badge><Badge tone={l.intent_level === "hot" ? "hot" : l.intent_level === "warm" ? "warm" : "muted"}>{l.intent_level} {l.intent_score}</Badge></div>
    <Notice q={await searchParams} />
    <Card title="Owner" action={l.owner_id ? (l.mine ? <Do name="lead_release" back={back} params={{ id }}><button className={BTN_QUIET}>Release to the pool</button></Do> : undefined) : <Do name="lead_claim" back={back} params={{ id }}><button className={BTN}>Claim this lead</button></Do>}>
      <p className="text-sm font-mono text-white/70">{l.owner_id ? `${l.mine ? "You" : l.owner_name}${l.claimed_at ? ` since ${when(l.claimed_at)}` : ""}.` : "In the open pool. Contact details show in full once the lead is yours."} First reply due {when(l.reply_due_at)}{l.first_reply_at ? `, sent ${when(l.first_reply_at)}` : ""}.</p>
      {l.mine && <Do name="lead_hold" back={back} params={{ id, "minutes:int": "10" }}><button className={BTN_QUIET}>I am on a call with this lead (hold 10 minutes)</button></Do>}
    </Card>
    <Card title="Details"><dl className="grid sm:grid-cols-[10rem_1fr] gap-x-6 gap-y-2 text-sm font-mono">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-white/50">{k}</dt><dd className="text-white/85 break-words">{v}</dd></div>)}</dl>
      {l.message && <p className="text-sm font-mono text-white/80 whitespace-pre-wrap border-t border-white/10 pt-3">{l.message}</p>}</Card>
    {number && <Card title="Phone">
      {(l.mine || l.phone_unlocked || l.phone_people) && <form action={callLead}><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} /><button className={BTN} data-testid="call-shared-line">Call in the browser (shared line)</button></form>}
      <PhoneButtons number={number} from={shared} />
      <p className="text-xs font-mono text-white/50">Calls and texts run on the shared line. Greet with your own name only; texts are signed with your first name.</p>
      <form action={sendLeadText} className="space-y-2 border-t border-white/10 pt-3"><input type="hidden" name="id" value={id} /><label className="sr-only" htmlFor="text-body">Text message</label><textarea id="text-body" name="body" rows={2} maxLength={600} required className={INPUT} placeholder="Text this lead from the shared line" /><button className={BTN_QUIET}>Send text</button></form>
      <Do name="phone_note" back={back} params={{ id }} className="space-y-2 border-t border-white/10 pt-3"><label className="sr-only" htmlFor="phone-note">Phone note</label><textarea id="phone-note" name="p.body" rows={2} maxLength={4000} required className={INPUT} placeholder="Phone note: what was said on the call" /><button className={BTN_QUIET}>Add phone note</button></Do>
      {pn.rows.length ? <ul className="space-y-2">{pn.rows.map((n) => <li key={n.id} className="text-sm font-mono text-white/80 border-t border-white/10 pt-2"><span className="text-white/50">{when(n.at)} {n.author}{n.from_call ? " (from a call)" : ""}</span><span className="block whitespace-pre-wrap">{n.body}</span></li>)}</ul> : <Empty>No phone notes for this number yet.</Empty>}
    </Card>}
    {!number && l.phone && !l.phone_people && <Card title="Phone">
      {l.phone_ask_open ? <p className="text-sm font-mono text-white/70">You asked an Admin to show the number.</p>
        : <Do name="lead_phone_ask" back={back} params={{ id }}><button className={BTN_QUIET}>Ask an Admin to show the number</button></Do>}
    </Card>}
    {l.phone && l.phone_people && <Card title="Who sees the phone">
      <p className="text-sm font-mono text-white/70">Sales see a lead&apos;s contact in full only on a lead they hold. Show the number to one person here; it is hidden again by itself when the lead goes to someone else.</p>
      {(l.phone_unlocks ?? []).map((u) => <Do key={u.staff_id} name="lead_phone_hide" admin back={back} params={{ id, to: u.staff_id }} className="flex flex-wrap items-center gap-2 text-sm font-mono text-white/80">
        <span>Shown to {u.name} since {when(u.since)}{u.by ? ` by ${u.by}` : ""}{u.reason ? `: ${u.reason}` : ""}</span><button className={BTN_QUIET}>Hide it again</button></Do>)}
      {l.phone_people.filter((p) => !(l.phone_unlocks ?? []).some((u) => u.staff_id === p.id)).map((p) => <Do key={p.id} name="lead_phone_unlock" admin back={back} params={{ id, to: p.id }} className="flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor={`why-${p.id}`}>Reason (optional)</label><input id={`why-${p.id}`} name="p.reason" maxLength={300} placeholder="Reason (optional)" className={INPUT} /><button className={BTN}>{`Show the phone to ${p.name}`}</button></Do>)}
    </Card>}
    <Card title="Update status">
      <Do name="lead_status" back={back} params={{ id }} className="flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor="status">Status</label><select id="status" name="p.status" className={INPUT} defaultValue="contacted">{STATUSES.map((s) => <option key={s} value={s} className="bg-gray-900">{s}</option>)}</select>
        <label className="sr-only" htmlFor="reason">Reason</label><input id="reason" name="p.reason" placeholder="Reason (needed for lost)" className={INPUT} maxLength={300} /><button className={BTN}>Save status</button>
      </Do></Card>
    <Card title="Notes">
      <Do name="lead_note" back={back} params={{ id }} className="space-y-2"><label className="sr-only" htmlFor="note">Note</label><textarea id="note" name="p.body" rows={3} maxLength={2000} required className={INPUT} placeholder="What was said, what happens next" /><input name="p.next_step" placeholder="Next step (optional)" aria-label="Next step" className={INPUT} maxLength={200} /><button className={BTN}>Add note</button></Do>
      {l.notes.length ? <ul className="space-y-2">{l.notes.map((n) => <li key={n.id} className="text-sm font-mono text-white/80 border-t border-white/10 pt-2"><span className="text-white/50">{when(n.at)} {n.author}</span><span className="block whitespace-pre-wrap">{n.body}</span></li>)}</ul> : <Empty>No notes yet.</Empty>}
    </Card>
    <Card title="Enquiries">{l.enquiries.length ? <Table head={["Number", "Status", "Received", "Proposal"]} rows={l.enquiries.map((e) => [e.number, e.status, when(e.created_at), <Link key="p" href={`/staff/proposals/${e.id}`} className="underline text-white">{["proposal", "won"].includes(e.status) ? "Open the proposal" : "Write the proposal"}</Link>])} /> : <Empty>No enquiry form was sent for this lead.</Empty>}</Card>
    <Card title="Visitor history">{l.visits.length ? <Table head={["When", "What", "Page"]} rows={l.visits.map((v) => [when(v.at), v.kind.replace(/_/g, " "), v.path])} /> : <Empty>No page history. The visitor chose essential cookies only, or came by phone.</Empty>}</Card>
  </>)
}
