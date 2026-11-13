import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { AlertRow, Q, SiteAlert } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export default async function Alerts({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: AlertRow[]; site: SiteAlert[]; unread: number }>("staff_read", "alerts", { limit: 100 })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Alerts</h1>
    <Notice q={await searchParams} />
    <Card title="Site alerts">{r.site.length ? <Table head={["Raised", "Alert", ""]} rows={r.site.map((a) => [when(a.raised_at), <span key="t"><Badge tone={a.severity === "critical" ? "hot" : "warm"}>{a.severity}</Badge> {a.title}<span className="block text-white/50">{a.detail}</span></span>, a.url ? <Link key="u" href={a.url} className="underline">Open</Link> : ""])} /> : <Empty>The site is healthy.</Empty>}</Card>
    <Card title="My alerts" action={r.unread ? <Do name="alert_read" back="/staff/alerts"><button className={BTN_QUIET}>Mark all read</button></Do> : undefined}>
      {r.rows.length ? <Table head={["When", "Alert", ""]} rows={r.rows.map((a) => [when(a.created_at), <span key="t" className={a.read_at ? "text-white/50" : "text-white"}>{a.tier === "urgent" && <Badge tone="hot">urgent</Badge>} {a.title}<span className="block text-white/50">{a.body}</span></span>, <Link key="u" href={a.url} className="underline">Open</Link>])} /> : <Empty>No alerts yet.</Empty>}
    </Card>
    <Card title="Report a problem"><Do name="bug_report" back="/staff/alerts" className="space-y-2"><label className="sr-only" htmlFor="bug">What went wrong</label><textarea id="bug" name="p.body" rows={3} required minLength={3} maxLength={4000} className="min-h-10 px-3 py-2 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full" placeholder="What went wrong, and on which page" /><button className={BTN_QUIET}>Send report</button></Do></Card>
  </>)
}
