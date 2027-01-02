import { PayLink } from "./PayLink"
import { BTN_QUIET, Do, INPUT, when } from "./ui"

export interface Stop { kind: string; why: string; at: string; by: string | null }
/** An open invoice for who collects it: the link to pay it, one reminder a day, and a stop when the client will not pay or disputes it. */
export function Collect({ i, stop, back, end, link = true }: { i: { id: string; number: string }; stop?: Stop | null; back: string; end: boolean; /** false: the page shows the pay link itself */ link?: boolean }) {
  if (stop) return <div className="space-y-2 rounded-md border border-amber-400/40 bg-amber-400/10 p-3"><p className="text-sm font-mono text-amber-100">{stop.kind === "refused" ? "The client says they will not pay." : "The client disputes this invoice."} No reminder goes out. {stop.by}, {when(stop.at)}: {stop.why}</p>
    {end && <Do name="invoice_stop" back={back} params={{ invoice_id: i.id, kind: "end" }} className="flex flex-wrap gap-2"><input name="p.why" required minLength={3} maxLength={300} aria-label={`What changed on ${i.number}`} placeholder="What changed" className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Allow reminders again</button></Do>}</div>
  return <><div className="flex flex-wrap gap-2">{link && <PayLink invoice={i.id} number={i.number} />}<Do name="invoice_remind" back={back} params={{ invoice_id: i.id }}><button data-bm="ghost" className={BTN_QUIET}>Send a payment reminder</button></Do></div>
    <details><summary className="cursor-pointer min-h-11 content-center text-sm font-mono text-white/80 underline">They will not pay, or dispute it</summary>
      <Do name="invoice_stop" back={back} params={{ invoice_id: i.id }} className="space-y-2">
        <select name="p.kind" required defaultValue="" aria-label={`What happened with ${i.number}`} className={INPUT}><option value="" className="bg-gray-900">What happened?</option><option value="refused" className="bg-gray-900">They refuse to pay</option><option value="disputed" className="bg-gray-900">They dispute the invoice</option></select>
        <input name="p.why" required minLength={3} maxLength={300} aria-label={`What the client said about ${i.number}`} placeholder="What they said" className={INPUT} /><button data-bm="ghost" className={BTN_QUIET}>Stop the reminders and tell Finance</button></Do></details></>
}
