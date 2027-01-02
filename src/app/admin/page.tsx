import Link from "next/link"
import type { HealStatus } from "@almash/kit/heal"
import { Card, Empty, Failed, Hero, Row, Table, TILE_GRID, Tile } from "@/features/portal/ui"
import { decisionQueues, decisionsFor, inWords, setupFor, type Desk } from "@/features/portal/needs"
import type { SettingRow } from "@/features/portal/settings-model"
import type { SiteAlert } from "@/features/portal/types"
import { longDate, torontoToday } from "@/lib/dates"
import { money } from "@/lib/money"
import { settled } from "@/lib/settle"
import { rpc } from "@/lib/db/repo"
import { door, requireStaff } from "@/server/staff-session"

export const metadata = { title: "Admin home | TokenRocket" }

type Money = Desk & { aging: Array<{ currency: string; cents: number }>; received: Array<{ currency: string; month_cents: number | null; year_cents: number | null }>; last_close: string | null }
interface Health { client_errors: unknown[]; outbox_queued: number; outbox_failed: number; email_jobs_pending: number; gsc: { status?: string } | null }
const SHORTCUTS: Array<[string, string, string]> = [["Prices", "/admin/prices", "Packages and add-ons for proposals"], ["Team", "/admin/team", "Who works here and their role"], ["Settings", "/admin/settings", "Everything that changes without a deploy"], ["KPIs", "/admin/kpis", "The week against its targets"],
  ["Accounting", "/staff/accounting", "Close a month, download the books"], ["Company documents", "/admin/company-documents", "Versions of every company file"], ["Clients", "/admin/clients", "Client accounts"], ["Audit", "/admin/audit", "Who changed what"]]

// Admin home: what only an Admin can decide, the money, the health of the site and what is still to set up. Existing
// reads only; each one stands alone, so one that fails leaves a note and the rest of the page.
export default async function AdminHome() {
  const me = await requireStaff(true), read = <T,>(name: string, p: Record<string, unknown> = {}) => settled(door<T>("admin_read", name, p), name), staff = <T,>(name: string, p: Record<string, unknown> = {}) => settled(door<T>("staff_read", name, p), name)
  const all = await Promise.all([staff<Money>("money"), read<Health>("health"), settled(rpc<HealStatus>("heal_status", { p_by: me.id }), "heal"), staff<{ counts: Record<string, number> }>("reviews"), staff<{ counts: Record<string, number> }>("bug_reports", { limit: 1 }),
    staff<{ counts: Record<string, number> }>("social"), read<{ rows: Array<{ delete_asked_at: string | null; closed_at: string | null }> }>("clients", { limit: 200 }), staff<{ rows: Array<{ asks: number }> }>("projects", { status: "now", limit: 200 }),
    read<{ wallets: Array<{ active: boolean }> }>("wallets"), read<{ items: Array<{ active: boolean }> }>("prices"), read<{ rows: SettingRow[] }>("settings"), staff<{ site: SiteAlert[] }>("alerts", { limit: 1 }), read<{ chains: Array<{ delivers: boolean }>; prices: unknown[] }>("seo_pages")])
  const [mr, hr, healr, rev, bug, soc, cli, pro, wal, pri, set, ale, seo] = all
  const m = mr.value, h = hr.value, heal = healr.value, alerts = ale.value, wallets = wal.value, prices = pri.value
  const facts = { money: m, reviews: rev.value?.counts, bugs: bug.value?.counts, drafts: soc.value && (soc.value.counts.draft ?? 0), closing: cli.value?.rows.filter((c) => c.delete_asked_at && !c.closed_at).length,
    asks: pro.value?.rows.filter((p) => p.asks > 0).length, failed_emails: h?.outbox_failed, escalated: heal?.counts.escalated }, failed = all.some((x) => !x.ok)
  const setup = setupFor({ settings: Object.fromEntries((set.value?.rows ?? []).map((r) => [r.key, r.value])), wallets: wallets ? wallets.wallets.filter((w) => w.active).length : null, prices: prices ? prices.items.filter((i) => i.active).length : null, gsc: h ? Boolean(h.gsc?.status === "connected") : null,
    chains: seo.value ? seo.value.chains.filter((c) => c.delivers).length : null, seo_prices: seo.value ? seo.value.prices.length : null })
  const owed = (cur: string) => (m?.aging ?? []).filter((a) => a.currency === cur).reduce((n, a) => n + a.cents, 0)
  const currencies = [...new Set([...(m?.received ?? []), ...(m?.aging ?? [])].map((x) => x.currency))]
  return (<>
    <Hero eyebrow={`${longDate(torontoToday())} · What only an Admin decides`} title="Admin home" lead={inWords(decisionsFor(facts)) || (failed ? "Part of this page could not be read. Open the lists to see what waits." : "Nothing waits for a decision. Today shows what the team is on.")}
      actions={[{ label: "Today", href: "/staff" }, { label: "Money", href: "/staff/money" }, { label: "Settings", href: "/admin/settings" }]} tiles={decisionQueues(facts)} />
    {failed && <Failed>Some of this page could not load just now. Reload it in a moment.</Failed>}
    {alerts?.site.map((a) => <Failed key={a.id}><strong>{a.title}.</strong> {a.detail} {a.url && <Link href={a.url} className="underline">Open</Link>}</Failed>)}
    {setup.length > 0 && <Card title="Still to set up"><ul className="today-rows">{setup.map((s) => <Row key={s.label} title={s.label} href={s.href}><span className="block text-sm text-white/75">{s.why}</span></Row>)}</ul></Card>}
    {m && <Card title="Money" action={<Link href="/staff/money" className="underline">Open Money</Link>}>
      {currencies.length ? <Table head={["Currency", "In this month", "In this year", "Still owed"]} rows={currencies.map((c) => { const r = m.received.find((x) => x.currency === c); return [c.toUpperCase(), money(r?.month_cents ?? 0, c), money(r?.year_cents ?? 0, c), money(owed(c), c)] })} /> : <Empty>No payment has come in and nothing is owed yet.</Empty>}
      <p className="text-sm font-sans text-white/75">{m.open_invoices} open {m.open_invoices === 1 ? "invoice" : "invoices"}, {m.overdue_invoices} overdue. Books closed through {m.last_close ?? "no month yet"}.</p></Card>}
    <Card title="Site health" action={<Link href="/admin/health" className="underline">Open Site health</Link>}><div className={TILE_GRID}>
      {h && <><Tile label="Emails failed" value={h.outbox_failed} href="/admin/emails?q=failed" late /><Tile label="Emails waiting" value={h.outbox_queued + h.email_jobs_pending} href="/admin/emails" /><Tile label="Browser errors" value={h.client_errors.length} href="/admin/health" /></>}
      {heal && <><Tile label="Fixed by itself, 7 days" value={heal.counts.healed_7d} href="/admin/self-healing" /><Tile label="Still open" value={heal.counts.open + heal.counts.escalated} href="/admin/self-healing" /></>}
    </div></Card>
    <Card title="Shortcuts"><ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">{SHORTCUTS.map(([label, href, about]) => <li key={href}><Link href={href} className="link-card"><span className="block font-sans font-semibold text-white">{label}</span><span className="block text-sm font-sans text-white/70">{about}</span></Link></li>)}</ul></Card>
  </>)
}
