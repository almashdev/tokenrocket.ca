import Link from "next/link"
import { ChevronRight } from "lucide-react"
import type { Need } from "./needs"
import { longDate, shortDate, shortWhen } from "@/lib/dates"
import { isValidElement, type ReactNode } from "react"
import { act } from "@/server/actions/staff"
import { BTN, BTN_QUIET, INPUT } from "./look"
import { SaidOnce } from "@almash/kit/ui/said"
import { listData, type ListOptions } from "@almash/kit/list"
import { ListRows, ListTools } from "@almash/kit/list/tools"
import "@almash/kit/list/list.css"

// Portal building blocks: one button style, one table style, one form shape for every staff and admin screen.
export { BTN, BTN_QUIET, INPUT }

export const Card = ({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
    {(title || action) && <div className="flex flex-wrap items-center justify-between gap-3">{title && <h2 className="text-lg font-sans font-bold text-white">{title}</h2>}{action}</div>}
    {children}
  </section>)
/** (owner: "you can fit more than 2 buttons side by side on the top dash"): a phone shows three Today tiles a row. */
export const TILE_GRID = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-5"
/** Tiles with longer words or amounts: two a row on a phone. */
export const TILE_PAIRS = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-3"
export const Tile = ({ label, value, href }: { label: string; value: ReactNode; href?: string }) => {
  const body = <><div className={`${typeof value === "string" && !/\d/.test(value) ? "text-lg" : "text-2xl"} sm:text-3xl font-sans font-extrabold text-white tabular-nums`}>{value}</div><div className="text-xs font-mono text-white/60 mt-1 break-words">{label}</div></>
  return href ? <Link href={href} className="block rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:p-4 hover:border-red-600/40">{body}</Link> : <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:p-4">{body}</div>
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm font-mono text-white/60 py-4">{children}</p>
/** A number, an amount, a reference or a plain date stays on one line of a wide table; a time breaks only after its day. */
const ONE_LINE = /^(TR-[\w-]+|\d{4}-\d\d-\d\d|[A-Z]{3} [\d,.]+|[\d,.$%]+)$/
const oneLine = (c: ReactNode): boolean => { const t = isValidElement<{ children?: ReactNode }>(c) ? c.props.children : c; return typeof t === "string" && ONE_LINE.test(t) }
const DAY_TIME = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}:\d\d) ([ap]\.m\.)$/
const cell = (c: string | number): string => String(c).replace(DAY_TIME, "$1\u00a0$2, $3\u00a0$4")
/** Rows and columns; on a phone each row is a card (globals.css, .pt). An empty cell is left out of the card.
 *  From 8 rows on it can be searched, filtered and sorted (@almash/kit/list); `list` says what the columns do not. */
/** A stored date ("2027-01-02") is never shown as it is stored. */
const dated = (c: ReactNode, words: (d: string) => string): ReactNode => (typeof c === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c) ? words(c) : c)
/** ids: what each row is known by, so an alert can open the page on its row (?on=<id>). */
export function Table({ head, rows, list, ids }: { head: string[]; rows: ReactNode[][]; list?: ListOptions; ids?: string[] }) {
  const drawn = rows.map((r, i) => <tr key={ids?.[i] ?? i} role="row" className="border-t border-white/10">{r.map((x) => dated(x, shortDate)).map((c, j) => <td key={j} role="cell" data-label={(head[j] ?? "").trim()} className={`px-3 first:pl-0 py-2 align-top text-white/80 ${oneLine(c) ? "sm:whitespace-nowrap" : ""}`}>{typeof c === "string" || typeof c === "number" ? (c === "" ? null : <span>{cell(c)}</span>) : c}</td>)}</tr>)
  return (
    <ListTools data={listData(drawn, head, list)}><div className={`pt-box ${head.length >= 7 ? "pt-many" : head.length >= 6 ? "pt-some" : ""} sm:overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500`} tabIndex={0} role="group" aria-label={`Table: ${head.filter((h) => h.trim()).join(", ")}`}><table role="table" className="pt min-w-full text-sm font-mono">
      <thead role="rowgroup"><tr role="row">{head.map((h, i) => <th key={i} role="columnheader" scope="col" className="text-left font-semibold text-white/60 px-3 first:pl-0 py-2 whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody role="rowgroup"><ListRows /></tbody>
    </table></div></ListTools>)
}
/** Names and values, one line each; a line with no value is left out. */
export const Facts = ({ rows }: { rows: Array<[string, ReactNode]> }) => (
  <div className="pt-box"><dl className="facts grid grid-cols-[minmax(6rem,34%)_minmax(0,1fr)] sm:grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm font-mono">{rows.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
    <div key={k} className="contents"><dt className="text-white/60">{k}</dt><dd className="text-white/85 break-words min-w-0">{dated(v, longDate)}</dd></div>))}</dl></div>)
/** A row of links that change what the page lists. The choice is in the address, so it survives a reload and can be sent on. */
export const Tabs = ({ label, items }: { label: string; items: Array<{ label: string; href: string; on: boolean }> }) => (
  <nav aria-label={label} className="flex flex-wrap gap-2">{items.map((t) => <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined}
    className={`inline-flex items-center min-h-11 sm:min-h-10 px-4 rounded-full text-sm font-sans font-semibold border ${t.on ? "bg-red-600 border-red-600 text-white" : "border-white/15 text-white/75 hover:text-white hover:bg-white/5"}`}>{t.label}</Link>)}</nav>)
/** Narrow a list by words. The words stay in the address; `keep` carries the page's other choices along. */
export const FindIn = ({ action, q, label, keep }: { action: string; q?: string; label: string; keep?: Record<string, string> }) => (
  <form action={action} role="search" className="flex flex-wrap sm:flex-nowrap gap-2">{Object.entries(keep ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    <input name="q" type="search" defaultValue={q ?? ""} aria-label={label} placeholder={label} maxLength={60} className={`${INPUT} flex-1 min-w-0 sm:max-w-xs`} /><button data-bm="ghost" className={BTN_QUIET}>Find</button>
    {q ? <Link href={keep && Object.keys(keep).length ? `${action}?${new URLSearchParams(keep)}` : action} className="inline-flex items-center min-h-11 sm:min-h-10 px-2 text-sm font-mono underline text-white/70">Show all</Link> : null}</form>)
/** Every word typed is somewhere in the row. */
export const matches = (q: string | undefined, ...cells: unknown[]): boolean => {
  const all = cells.join(" ").toLowerCase()
  return String(q ?? "").toLowerCase().split(/\s+/).every((w) => all.includes(w))
}
/** What waits, most pressing first: each line opens the page where it is done. */
export const Needs = ({ rows, none }: { rows: Need[]; none: ReactNode }) => rows.length ? (
  <ul className="grid md:grid-cols-2 gap-2">{rows.map((n) => <li key={n.label}><Link href={n.href} className={`relative flex flex-wrap items-center gap-x-4 min-h-14 pl-[16px] pr-[40px] py-2 rounded-md border hover:bg-white/5 ${n.late ? "border-red-600/50 bg-red-600/10" : "border-white/10"}`}>
    <span className="text-2xl font-sans font-extrabold text-white tabular-nums min-w-8">{n.count}</span><span className="flex-[1_1_min(100%,8rem)] min-w-0 text-sm font-mono text-white/85">{n.label}{n.late && <span className="block text-xs text-red-300">late</span>}</span><ChevronRight size={18} aria-hidden="true" className="absolute right-[14px] top-1/2 -translate-y-1/2 text-white/60" /></Link></li>)}</ul>) : <Empty>{none}</Empty>
export const Failed = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-mono text-amber-100">{children}</p>
export const Badge = ({ tone, children }: { tone?: "hot" | "warm" | "ok" | "muted"; children: ReactNode }) => (
  <span className={`inline-block max-w-full sm:whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-mono border ${tone === "hot" ? "bg-red-600/20 border-red-600/40 text-red-300" : tone === "warm" ? "bg-amber-500/10 border-amber-500/30 text-amber-300" : tone === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-white/5 border-white/10 text-white/60"}`}>{children}</span>)
export const when = (iso: string | null | undefined): string => shortWhen(iso)

/** A form that calls one door action and returns to `back`. */
export function Do({ name, back, admin, params, children, className }: { name: string; back: string; admin?: boolean; params?: Record<string, string>; children: ReactNode; className?: string }) {
  return (
    <form action={act} className={className}>
      <input type="hidden" name="call" value={admin ? "admin_do" : "staff_do"} /><input type="hidden" name="name" value={name} /><input type="hidden" name="back" value={back} />
      {Object.entries(params ?? {}).map(([k, v]) => <input key={k} type="hidden" name={`p.${k}`} value={v} />)}
      {children}
    </form>)
}
export function Notice({ q }: { q: { error?: string; done?: string; note?: string } }) {
  if (q.error) return <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>
  if (q.done) return <SaidOnce text={q.note?.slice(0, 300) || "Saved."} params={["done", "note"]} />
  return null
}
