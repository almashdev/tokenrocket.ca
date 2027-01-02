import type { ReactNode } from "react"
import { clientAct } from "@/server/actions/client"
import { DONE, STATUS, UPDATE } from "./words"
import { SaidOnce } from "@almash/kit/ui/said"

// The client portal's building blocks, in the site's look.
export const BOX = "rounded-xl border border-white/10 bg-[#0a0d16] p-5 space-y-3"
export const H1 = "text-3xl font-sans font-extrabold text-white"
export const H2 = "text-xl font-sans font-bold text-white"
export const BTN = "inline-flex items-center justify-center min-h-11 px-5 py-2 text-center rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold"
export const BTN_QUIET = "inline-flex items-center justify-center min-h-11 px-5 py-2 text-center rounded-md border border-white/20 text-white text-sm font-sans font-semibold hover:bg-white/5"
export const INPUT = "min-h-11 w-full rounded-md bg-white/5 border border-white/15 px-3 text-white font-mono text-sm"

/** How many milestones are done, as words and a bar. */
export const Progress = ({ done, of }: { done: number; of: number }) => (
  <div className="space-y-1"><p className="font-mono text-sm text-white/80">{done} of {of} milestones done</p>
    <div aria-hidden="true" className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-red-600" style={{ width: `${Math.round((done / of) * 100)}%` }} /></div></div>)

/** A client write: the kind, its fields, and where to come back to. */
export function Act({ kind, back, fields, children, className }: { kind: string; back: string; fields?: Record<string, string>; children: ReactNode; className?: string }) {
  return (
    <form action={clientAct} className={className}>
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="back" value={back} />
      {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
    </form>)
}
export function Said({ q }: { q: { error?: string; done?: string } }) {
  if (q.error) return <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>
  if (q.done) return <SaidOnce text={DONE[q.done] ?? "Saved."} params={["done"]} className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-mono text-emerald-200" />
  return null
}
export { STATUS, UPDATE }
