import Link from "next/link"
import { shortWhen } from "@/lib/dates"
import type { ReactNode } from "react"
import { act } from "@/server/actions/staff"

// Portal building blocks: one button style, one table style, one form shape for every staff and admin screen.
export const BTN = "inline-flex items-center justify-center min-h-10 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold disabled:opacity-60"
export const BTN_QUIET = "inline-flex items-center justify-center min-h-10 px-4 rounded-md border border-white/20 text-white text-sm font-sans font-semibold hover:bg-white/5"
export const INPUT = "min-h-10 px-3 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full"

export const Card = ({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-3">
    {(title || action) && <div className="flex items-center justify-between gap-3">{title && <h2 className="text-lg font-sans font-bold text-white">{title}</h2>}{action}</div>}
    {children}
  </section>)
/** (owner: "you can fit more than 2 buttons side by side on the top dash"): a phone shows three Today tiles a row. */
export const TILE_GRID = "grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-5"
export const Tile = ({ label, value, href }: { label: string; value: ReactNode; href?: string }) => {
  const body = <><div className="text-2xl sm:text-3xl font-sans font-extrabold text-white tabular-nums">{value}</div><div className="text-xs font-mono text-white/50 mt-1 break-words">{label}</div></>
  return href ? <Link href={href} className="block rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:p-4 hover:border-red-600/40">{body}</Link> : <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:p-4">{body}</div>
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm font-mono text-white/50 py-4">{children}</p>
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto -mx-4 sm:mx-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500" tabIndex={0} role="group" aria-label={`Table: ${head.filter(Boolean).join(", ")}`}><table className="min-w-full text-sm font-mono">
      <thead><tr>{head.map((h) => <th key={h} scope="col" className="text-left font-semibold text-white/50 px-4 py-2 whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-white/5">{r.map((c, j) => <td key={j} className="px-4 py-2 align-top text-white/80">{c}</td>)}</tr>)}</tbody>
    </table></div>)
}
export const Badge = ({ tone, children }: { tone?: "hot" | "warm" | "ok" | "muted"; children: ReactNode }) => (
  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-mono border ${tone === "hot" ? "bg-red-600/20 border-red-600/40 text-red-300" : tone === "warm" ? "bg-amber-500/10 border-amber-500/30 text-amber-300" : tone === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-white/5 border-white/10 text-white/60"}`}>{children}</span>)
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
export function Notice({ q }: { q: { error?: string; done?: string } }) {
  if (q.error) return <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>
  if (q.done) return <p role="status" className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-mono text-emerald-200">Saved.</p>
  return null
}
