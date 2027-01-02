import { stop } from '@almash/kit/time';
import Link from "next/link"
import { HALF_HOURS, clock, groupPerson } from "@almash/kit/alerts"
import { AlertList } from "@almash/kit/alerts/list"
import { OpenedSeen } from "@almash/kit/alerts/seen"
import "@almash/kit/alerts/alert-list.css"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { AlertRow, Q, SiteAlert } from "@/features/portal/types"
import { seeAlerts } from "@/server/actions/alert-seen"
import { door } from "@/server/staff-session"

export const metadata = { title: "Alerts" }

export default async function Alerts({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: AlertRow[]; site: SiteAlert[]; unread: number }>("staff_read", "alerts", { limit: 100 })
  const pr = await door<{ prefs: { quiet_on: boolean; quiet_from: number; quiet_until: number; focus_until: string | null } | null; held: number; timezone: string; emails: { evening_digest: boolean; weekly_digest: boolean; calendar_invites: boolean } | null; evening_hour: number; digest_hour: number; rules: Array<{ rule: string; label: string; tier: string; enabled: boolean; hint: string | null }> }>("staff_read", "alert_prefs")
  const prefs = pr.prefs ?? { quiet_on: true, quiet_from: 1260, quiet_until: 480, focus_until: null }
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Alerts</h1>
    <Notice q={await searchParams} />
    <Card title="Site alerts">{r.site.length ? <Table head={["Raised", "Alert", ""]} rows={r.site.map((a) => [when(a.raised_at), <span key="t"><Badge tone={a.severity === "critical" ? "hot" : "warm"}>{a.severity}</Badge> {a.title}<span className="block text-white/65">{a.detail}</span></span>, a.url ? <Link key="u" href={a.url} className="underline">Open</Link> : ""])} /> : <Empty>The site is healthy.</Empty>}</Card>
    <Card title="My alerts" action={r.unread ? <Do name="alert_read" back="/staff/alerts"><button data-bm="ghost" className={BTN_QUIET}>Mark all read</button></Do> : undefined}>
      <OpenedSeen cards={groupPerson(r.rows).map((g) => g.lines.map((l) => l.id))} seen={seeAlerts}><AlertList items={r.rows} empty="No alerts yet." /></OpenedSeen>
    </Card>
    <Card title="Emails I asked for">
      <p className="text-sm font-sans text-white/80">The daily digest comes every morning. These are extra, and come only when there is something to say.</p>
      <Do name="my_emails_save" back="/staff/alerts" className="space-y-3">
        {([["evening_digest", "Evening digest", `At ${clock(pr.evening_hour * 60)}, what is still open from today.`], ["weekly_digest", "Weekly digest", `On Monday at ${clock(pr.digest_hour * 60)}, last week in numbers.`],
          ["calendar_invites", "Calendar invitations", "For each new milestone and start of a project you lead. It moves and goes in your calendar with the plan."]] as const).map(([k, l, about]) => (
          <div key={k} className="flex items-start gap-3 text-sm font-sans min-h-11 sm:min-h-10"><input type="checkbox" role="switch" className="switch shrink-0" id={k} name={`p.${k}`} defaultChecked={pr.emails?.[k] ?? false} aria-describedby={`${k}-about`} /><div><label htmlFor={k} className="text-white">{l}</label><p id={`${k}-about`} className="text-white/65">{about}</p></div></div>))}
        <button data-bm="primary" className={BTN}>Save my emails</button>
      </Do>
    </Card>
    <Card title="My quiet hours">
      <p className="text-sm font-mono text-white/70">During quiet hours ordinary alerts wait and show when the hours end. Urgent alerts always show at once. Times are {pr.timezone.replace(/_/g, " ")} time.{pr.held ? ` ${pr.held} alert${pr.held === 1 ? " is" : "s are"} waiting now.` : ""}{prefs.focus_until ? ` Focus time is on until ${stop(when(prefs.focus_until))}` : ""}</p>
      <Do name="alert_prefs_save" back="/staff/alerts" className="grid sm:grid-cols-[auto_1fr_1fr_1fr_auto] gap-3 items-end">
        <label className="flex items-center gap-2 text-sm font-mono text-white/80 min-h-10"><input type="checkbox" role="switch" className="switch" name="p.quiet_on" defaultChecked={prefs.quiet_on} />Quiet hours on</label>
        <label className="text-xs font-mono text-white/65">From<select name="p.quiet_from:int" defaultValue={String(prefs.quiet_from)} className={INPUT}>{HALF_HOURS.map((m) => <option key={m} value={m} className="bg-gray-900">{clock(m)}</option>)}</select></label>
        <label className="text-xs font-mono text-white/65">Until<select name="p.quiet_until:int" defaultValue={String(prefs.quiet_until)} className={INPUT}>{HALF_HOURS.map((m) => <option key={m} value={m} className="bg-gray-900">{clock(m)}</option>)}</select></label>
        <label className="text-xs font-mono text-white/65">Focus time (hold ordinary alerts now)<select name="p.focus_minutes:int" defaultValue="0" className={INPUT}>{[[0, "Off"], [30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [240, "4 hours"]].map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select></label>
        <button data-bm="primary" className={BTN}>Save</button>
      </Do>
      <Table head={["Alerts for my role", "How loud", ""]} rows={pr.rules.map((x) => [<span key="l">{x.label}{x.hint && <span className="block text-white/65">{x.hint}</span>}</span>, x.tier === "urgent" ? "Urgent: always at once" : x.tier === "digest" ? "Quiet: listed, no badge rush" : "Ordinary: waits for quiet hours", x.enabled ? "On" : "Off"])} />
    </Card>
    <Card title="Report a problem"><p className="text-sm font-mono text-white/70">Use the Report a bug button at the end of any page: it takes a picture of the page and sends what the browser saw. <Link href="/staff/bug-reports" className="underline">See your reports</Link>.</p></Card>
  </>)
}
