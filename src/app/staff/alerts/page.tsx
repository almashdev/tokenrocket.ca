import Link from "next/link"
import { HALF_HOURS, clock } from "@almash/kit/alerts"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import type { AlertRow, Q, SiteAlert } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export default async function Alerts({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: AlertRow[]; site: SiteAlert[]; unread: number }>("staff_read", "alerts", { limit: 100 })
  const pr = await door<{ prefs: { quiet_on: boolean; quiet_from: number; quiet_until: number; focus_until: string | null } | null; held: number; timezone: string; rules: Array<{ rule: string; label: string; tier: string; enabled: boolean; hint: string | null }> }>("staff_read", "alert_prefs")
  const prefs = pr.prefs ?? { quiet_on: true, quiet_from: 1260, quiet_until: 480, focus_until: null }
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Alerts</h1>
    <Notice q={await searchParams} />
    <Card title="Site alerts">{r.site.length ? <Table head={["Raised", "Alert", ""]} rows={r.site.map((a) => [when(a.raised_at), <span key="t"><Badge tone={a.severity === "critical" ? "hot" : "warm"}>{a.severity}</Badge> {a.title}<span className="block text-white/50">{a.detail}</span></span>, a.url ? <Link key="u" href={a.url} className="underline">Open</Link> : ""])} /> : <Empty>The site is healthy.</Empty>}</Card>
    <Card title="My alerts" action={r.unread ? <Do name="alert_read" back="/staff/alerts"><button className={BTN_QUIET}>Mark all read</button></Do> : undefined}>
      {r.rows.length ? <Table head={["When", "Alert", ""]} rows={r.rows.map((a) => [when(a.created_at), <span key="t" className={a.read_at ? "text-white/50" : "text-white"}>{a.tier === "urgent" && <Badge tone="hot">urgent</Badge>} {a.title}<span className="block text-white/50">{a.body}</span></span>, <Link key="u" href={a.url} className="underline">Open</Link>])} /> : <Empty>No alerts yet.</Empty>}
    </Card>
    <Card title="My quiet hours">
      <p className="text-sm font-mono text-white/70">During quiet hours ordinary alerts wait and show when the hours end. Urgent alerts always show at once. Times are {pr.timezone.replace(/_/g, " ")} time.{pr.held ? ` ${pr.held} alert${pr.held === 1 ? " is" : "s are"} waiting now.` : ""}{prefs.focus_until ? ` Focus time is on until ${when(prefs.focus_until)}.` : ""}</p>
      <Do name="alert_prefs_save" back="/staff/alerts" className="grid sm:grid-cols-[auto_1fr_1fr_1fr_auto] gap-3 items-end">
        <label className="flex items-center gap-2 text-sm font-mono text-white/80 min-h-10"><input type="checkbox" name="p.quiet_on" defaultChecked={prefs.quiet_on} className="size-4 accent-red-600" />Quiet hours on</label>
        <label className="text-xs font-mono text-white/50">From<select name="p.quiet_from:int" defaultValue={String(prefs.quiet_from)} className={INPUT}>{HALF_HOURS.map((m) => <option key={m} value={m} className="bg-gray-900">{clock(m)}</option>)}</select></label>
        <label className="text-xs font-mono text-white/50">Until<select name="p.quiet_until:int" defaultValue={String(prefs.quiet_until)} className={INPUT}>{HALF_HOURS.map((m) => <option key={m} value={m} className="bg-gray-900">{clock(m)}</option>)}</select></label>
        <label className="text-xs font-mono text-white/50">Focus time (hold ordinary alerts now)<select name="p.focus_minutes:int" defaultValue="0" className={INPUT}>{[[0, "Off"], [30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [240, "4 hours"]].map(([v, l]) => <option key={v} value={v} className="bg-gray-900">{l}</option>)}</select></label>
        <button className={BTN}>Save</button>
      </Do>
      <Table head={["Alerts for my role", "How loud", ""]} rows={pr.rules.map((x) => [<span key="l">{x.label}{x.hint && <span className="block text-white/50">{x.hint}</span>}</span>, x.tier === "urgent" ? "Urgent: always at once" : x.tier === "digest" ? "Quiet: listed, no badge rush" : "Ordinary: waits for quiet hours", x.enabled ? "On" : "Off"])} />
    </Card>
    <Card title="Report a problem"><Do name="bug_report" back="/staff/alerts" className="space-y-2"><label className="sr-only" htmlFor="bug">What went wrong</label><textarea id="bug" name="p.body" rows={3} required minLength={3} maxLength={4000} className="min-h-10 px-3 py-2 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full" placeholder="What went wrong, and on which page" /><button className={BTN_QUIET}>Send report</button></Do></Card>
  </>)
}
