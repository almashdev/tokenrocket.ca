import "@almash/kit/greetings/greetings.css"
import Link from "next/link"
import { GreetingsAdmin, type GreetingList } from "@almash/kit/greetings"
import { Badge, BTN_QUIET, Card, Do, Empty, Facts, Failed, Notice, Table, Tabs, when } from "@/features/portal/ui"
import { Editor } from "@/features/marketing/Editor"
import { calendarMonth, monthStep, type Entry } from "@/features/marketing/calendar"
import { kindName, peopleWord, reach, STATE, type Campaign, type Campaigns } from "@/features/marketing/model"
import { renderEmail } from "@/emails/templates"
import { greetingSave } from "@/server/actions/staff"
import { emailContext } from "@/server/email-pipeline"
import { door } from "@/server/staff-session"

export const metadata = { title: "Marketing email" }

const PAGE = "/admin/greetings"
type Query = Promise<{ error?: string; done?: string; note?: string; view?: string; id?: string; month?: string }>
const TONE = { draft: "muted", scheduled: "warm", sending: "hot", sent: "ok", stopped: "muted" } as const

// REQ-045: one email an Admin writes and sends to the people who agreed to marketing (0164), a month of what goes out, and the greeting
// each client gets on a holiday (words only: TokenRocket has no discount codes and no points).
export default async function Marketing({ searchParams }: { searchParams: Query }) {
  const q = await searchParams, view = q.view === "calendar" || q.view === "greetings" ? q.view : "emails"
  const [greet, d] = await Promise.all([view === "greetings" ? door<GreetingList>("admin_read", "greetings") : null, door<Campaigns>("admin_read", "campaigns", { month: q.month ?? "" })])
  const one = view === "emails" && q.id && q.id !== "new" ? d.rows.find((r) => r.id === q.id) : undefined
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Marketing email</h1>
    <Notice q={q} />
    {d.blocked === "address" && <Failed>No marketing email goes out until the <Link href="/admin/settings?section=business#s-brand.mailing_address" className="underline">mailing address</Link> is filled in.</Failed>}
    {d.blocked === "email" && <Failed>No marketing email goes out while email is switched off in <Link href="/admin/settings?section=emails#s-email.ses_enabled" className="underline">Settings</Link>.</Failed>}
    <Tabs label="Marketing email" items={[{ label: "Emails", href: PAGE, on: view === "emails" }, { label: "Calendar", href: `${PAGE}?view=calendar`, on: view === "calendar" }, { label: "Holiday greetings", href: `${PAGE}?view=greetings`, on: view === "greetings" }]} />
    {greet && <div data-voice-skip><Card><GreetingsAdmin data={greet} save={greetingSave} codes={false} points={false} /></Card></div>}
    {view === "calendar" && <Month d={d} />}
    {view === "emails" && (q.id ? <One key={one ? one.id + one.updated_at : "new"} d={d} row={one} missing={q.id !== "new" && !one} /> : <Everything d={d} />)}
  </>)
}

const back = <Link href={PAGE} className="inline-flex items-center min-h-11 text-sm font-sans underline text-white/70">All emails</Link>

function Everything({ d }: { d: Campaigns }) {
  return (
    <Card title="Emails you write" action={<Link href={`${PAGE}?id=new`} data-bm="primary" className="inline-flex items-center min-h-11 sm:min-h-10 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold">Write an email</Link>}>
      <p className="text-sm font-sans text-white/80">{reach(d)}</p>
      {d.rows.length ? <Table head={["Email", "State", "Leaves", "Sent", "Failed", "Unsubscribed"]} ids={d.rows.map((r) => r.id)} rows={d.rows.map((r) => [
        <span key="s"><Link href={`${PAGE}?id=${r.id}`} className="underline font-semibold text-white">{r.subject}</Link><span className="block text-white/60">{kindName(r.kind)}</span></span>,
        <Badge key="b" tone={TONE[r.status]}>{STATE[r.status]}</Badge>, r.send_at ? when(r.send_at) : "", ...(r.people ? [String(r.sent), String(r.failed), String(r.unsubscribed)] : ["", "", ""])])} />
        : <Empty>No email yet. Write one, look at it, send yourself a test, then pick its day.</Empty>}
    </Card>)
}

async function Preview({ row }: { row: Campaign }) {
  const ctx = await emailContext()
  const m = renderEmail("campaign", { name: "Ada", subject: row.subject, body: row.body, button_label: row.button_label, button_path: row.button_path }, { ...ctx, unsubscribeUrl: `${ctx.appUrl}/unsubscribe` })!
  // sandboxed: nothing in it runs and no link in it opens
  return <iframe title={`How the email looks: ${row.subject}`} srcDoc={m.html} sandbox="" className="w-full h-[34rem] rounded-lg border border-white/10 bg-[#020408]" />
}

async function One({ d, row, missing }: { d: Campaigns; row?: Campaign; missing: boolean }) {
  if (missing) return <Card action={back}><Empty>That email is not here any more.</Empty></Card>
  if (!row || row.status === "draft") return <Card title={row ? "Your draft" : "A new email"} action={back}><Editor draft={row ?? null} people={reach(d)} day={d.today} preview={row && <Preview row={row} />} /></Card>
  return (
    <Card title={row.subject} action={back}>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4 min-w-0">
          <Facts rows={[["State", <Badge key="b" tone={TONE[row.status]}>{STATE[row.status]}</Badge>], ["Kind", kindName(row.kind)], ["Leaves", when(row.send_at)], ["Scheduled by", row.by], ["Why it stopped", row.stop_reason], ["Finished", when(row.finished_at)],
            ...(row.started_at ? [["People", String(row.people)], ["Sent", String(row.sent)], ["Waiting", row.waiting ? String(row.waiting) : ""], ["Failed or came back", String(row.failed)], ["Left out", row.skipped ? String(row.skipped) : ""], ["Unsubscribed", String(row.unsubscribed)]] as Array<[string, string]>
              : row.status === "scheduled" ? [["Would get it", peopleWord(d.people)]] as Array<[string, string]> : [])]} />
          {row.started_at && <p className="text-xs font-sans text-white/60">Unsubscribed counts people who left the list within 14 days of getting it. We do not track who opens an email.</p>}
          {(row.status === "scheduled" || row.status === "sending") && <Do admin name="campaign_stop" back={`${PAGE}?id=${row.id}`} params={{ id: row.id }}><button data-bm="ghost" className={BTN_QUIET}>{row.status === "scheduled" ? "Stop it and change it" : "Stop sending"}</button></Do>}
        </div>
        <Preview row={row} />
      </div>
    </Card>)
}

const START = ["lg:col-start-1", "lg:col-start-2", "lg:col-start-3", "lg:col-start-4", "lg:col-start-5", "lg:col-start-6", "lg:col-start-7"]
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MARK: Record<Entry["tone"], string> = { email: "border-red-500", greeting: "border-amber-400/70", day: "border-white/25" }
function Month({ d }: { d: Campaigns }) {
  const m = calendarMonth(d.calendar), to = (by: number) => `${PAGE}?view=calendar&month=${monthStep(d.calendar.month, by)}`
  const empty = m.days.every((x) => !x.entries.length)
  return (
    <Card title={m.title} action={<div className="flex gap-2"><Link href={to(-1)} className={BTN_QUIET}>Earlier</Link><Link href={to(1)} className={BTN_QUIET}>Later</Link></div>}>
      {m.allMonth.length > 0 && <p className="text-sm font-sans text-white/80">All month: {m.allMonth.join(", ")}.</p>}
      {empty && <Empty>Nothing is planned in this month.</Empty>}
      <div aria-hidden="true" className="hidden lg:grid grid-cols-7 gap-2 text-xs font-sans font-semibold text-white/60">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
      <ol className="grid lg:grid-cols-7 gap-2">{m.days.map((x, i) => (
        <li key={x.on} className={`${x.entries.length ? "flex lg:block" : "hidden lg:block"} gap-3 min-w-0 lg:min-h-24 rounded-lg border p-2 ${x.on === d.today ? "border-red-500/60" : "border-white/10"} ${i ? "" : START[m.first]}`}>
          <span className="shrink-0 w-10 lg:w-auto text-sm font-sans font-bold text-white/80">{x.day}<span className="lg:sr-only block text-xs font-normal text-white/60">{WEEK[(m.first + i) % 7]!.slice(0, 3)}</span></span>
          <ul className="space-y-1.5 min-w-0">{x.entries.map((e, n) => (
            <li key={n} className={`border-l-2 pl-2 text-xs font-sans break-words ${MARK[e.tone]}`}>{e.id ? <Link href={`${PAGE}?id=${e.id}`} className="underline font-semibold text-white">{e.title}</Link> : <span className="text-white/90">{e.title}</span>}<span className="block text-white/60">{e.detail}</span></li>))}</ul>
        </li>))}</ol>
    </Card>)
}
