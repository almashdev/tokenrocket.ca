import type { View } from "@/server/view-as"

/** On every page of an account an Admin views (0165): whose it is, until when, and the way out. In the look of an alert, so nobody takes it for the client's own page. */
export function ViewBar({ v }: { v: View }) {
  const until = new Date(v.until).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Toronto" })
  return (
    <div role="status" data-testid="view-as" className="sticky top-0 z-50 print:hidden bg-amber-400 text-black">
      <div className="max-w-5xl mx-auto px-4 py-2 flex items-center justify-between gap-3 font-sans text-sm">
        <p className="min-w-0"><strong className="break-words">Viewing as {v.name}</strong> <span className="break-all">({v.email})</span>. You can look, not change. Ends at {until}.</p>
        <form method="post" action="/staff/view-as" className="shrink-0"><input type="hidden" name="do" value="stop" /><input type="hidden" name="kind" value={v.kind ?? "client"} /><button className="min-h-11 rounded-md bg-black px-5 font-semibold text-white hover:bg-black/80">Stop</button></form>
      </div>
    </div>)
}
/** Starts a view: one press, for an account that is open. */
export const ViewAs = ({ id, kind, name, className }: { id: string; kind: "client" | "investor"; name: string; className: string }) => (
  <form method="post" action="/staff/view-as"><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><button data-bm="ghost" className={className} aria-label={`View as ${name}`}>View as</button></form>)
