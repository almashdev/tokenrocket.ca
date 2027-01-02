import Link from "next/link"
import { Banknote, Bell, Bug, FolderKanban, HandCoins, ListTodo, Mail, MailX, MessageSquare, Megaphone, ShieldAlert, Star, UserRound, UserRoundX, type LucideIcon } from "lucide-react"
import { TodayHero, type TodayAction } from "@almash/kit/ui/today"
import type { Queue } from "./needs"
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
  <section className="rounded-xl border border-white/10 bg-[#0a0d16] p-4 sm:p-5 space-y-3">
    {(title || action) && <div className="card-head flex flex-wrap items-center justify-between gap-x-3 gap-y-1">{title && <h2 className="text-xl font-sans font-bold text-white">{title}</h2>}{action}</div>}
    {children}
  </section>)
/** (owner: "you can fit more than 2 buttons side by side on the top dash"): a phone shows three Today tiles a row. */
export const TILE_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,6.5rem),1fr))] gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-5"
/** Tiles with longer words or amounts: two a row on a phone. */
export const TILE_PAIRS = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-3"
/** `late`: red when it is not nought, for what is past its day or broken. */
export const Tile = ({ label, value, href, late }: { label: string; value: ReactNode; href?: string; late?: boolean }) => {
  const hot = late && value !== 0, box = `block rounded-xl border border-t-2 p-3 sm:p-4 ${hot ? "border-red-600/50 border-t-red-500 bg-red-600/10" : "border-white/10 border-t-white/25 bg-[#10141f]"}`
  const body = <><div className={`${typeof value === "string" && !/\d/.test(value) ? "text-lg" : typeof value === "string" ? "text-xl" : "text-2xl"} sm:text-3xl font-sans font-extrabold tabular-nums ${hot ? "text-red-300" : value === 0 ? "text-white/60" : "text-white"}`}>{value}</div><div className="text-xs font-sans font-medium text-white/75 mt-1 break-words">{label}</div></>
  return href ? <Link href={href} className={`${box} hover:bg-white/10`}>{body}</Link> : <div className={box}>{body}</div>
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm font-sans text-white/70 py-2">{children}</p>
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
/** `figures`: short numbers, so a phone shows three a line under the row's name instead of one a line. */
export function Table({ head, rows, list, ids, figures }: { head: string[]; rows: ReactNode[][]; list?: ListOptions; ids?: string[]; figures?: boolean }) {
  const drawn = rows.map((r, i) => <tr key={ids?.[i] ?? i} role="row" className="border-t border-white/10">{r.map((x) => dated(x, shortDate)).map((c, j) => <td key={j} role="cell" data-label={(head[j] ?? "").trim()} className={`px-3 first:pl-0 py-2 align-top text-white/80 ${oneLine(c) ? "sm:whitespace-nowrap" : ""}`}>{typeof c === "string" || typeof c === "number" ? (c === "" ? null : <span>{cell(c)}</span>) : c}</td>)}</tr>)
  return (
    <ListTools data={listData(drawn, head, list)}><div className={`pt-box ${figures ? "pt-figs" : ""} ${head.length >= 7 ? "pt-many" : head.length >= 6 ? "pt-some" : ""} sm:overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500`} tabIndex={0} role="group" aria-label={`Table: ${head.filter((h) => h.trim()).join(", ")}`}><table role="table" className="pt min-w-full text-sm font-sans">
      <thead role="rowgroup"><tr role="row">{head.map((h, i) => <th key={i} role="columnheader" scope="col" className="text-left font-semibold text-white/60 px-3 first:pl-0 py-2 whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody role="rowgroup"><ListRows /></tbody>
    </table></div></ListTools>)
}
/** Names and values, one line each; a line with no value is left out. */
export const Facts = ({ rows }: { rows: Array<[string, ReactNode]> }) => (
  <div className="pt-box"><dl className="facts grid grid-cols-[minmax(6rem,34%)_minmax(0,1fr)] sm:grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm font-sans">{rows.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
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
const ICON: Record<Queue["key"], LucideIcon> = { message: MessageSquare, lead: UserRound, task: ListTodo, refund: HandCoins, money: Banknote, project: FolderKanban, enquiry: Mail, alert: Bell, client: UserRoundX, site: ShieldAlert, email: MailX, bug: Bug, review: Star, post: Megaphone }
/** The head of Today and Admin home (kit TodayHero, almash REQ-159) in this brand's colours (globals.css). */
export const Hero = ({ tiles, ...p }: { eyebrow: string; title: string; lead: string; actions: TodayAction[]; tiles: Queue[] }) =>
  <TodayHero {...p} link={Link} tiles={tiles.map(({ key, ...t }) => { const Icon = ICON[key]; return { ...t, icon: <Icon aria-hidden="true" /> } })} />
/** A line of a short list: the whole line opens its record, its buttons sit beside it. */
export const Row = ({ title, href, children, acts }: { title: string; href?: string | null; children?: ReactNode; acts?: ReactNode }) => (
  <li className="today-row"><div className="today-row__main font-sans text-white">{href ? <Link href={href} className="today-row__open">{title}</Link> : <span className="font-semibold">{title}</span>}{children}</div>{acts && <div className="today-row__acts">{acts}</div>}</li>)
export const Failed = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-mono text-amber-100">{children}</p>
export const Badge = ({ tone, children }: { tone?: "hot" | "warm" | "ok" | "muted"; children: ReactNode }) => (
  <span className={`inline-block max-w-full sm:whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-mono border ${tone === "hot" ? "bg-red-600/20 border-red-600/40 text-red-300" : tone === "warm" ? "bg-amber-500/10 border-amber-500/30 text-amber-300" : tone === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-white/5 border-white/10 text-white/60"}`}>{children}</span>)
/** "Tell the client by email": off sends false (src/server/actions/staff.ts). */
export const TellSwitch = () => <label className="text-sm font-mono text-white/70 flex items-center gap-2 min-h-11"><input type="hidden" name="p.tell" value="false" /><input type="checkbox" role="switch" className="switch" name="p.tell" value="true" defaultChecked />Tell the client by email</label>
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
