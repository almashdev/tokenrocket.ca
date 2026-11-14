"use client"

import { useEffect, useState } from "react"
import { QUO_DESKTOP_KEY, callPlan, prettyNumber, quoMessage, isHandheld, type CallPlan } from "./quo-links"

// Call and Text for a lead's number, through Quo on the shared line. On a phone the Quo app opens with the number and
// from= the shared number. On a computer the Quo web app opens and the number is copied, ready to paste in its dialer
// (or the Quo desktop app takes the call when this computer is set to it). Greet with your own name only.
const BTN = "inline-flex items-center justify-center min-h-11 px-4 rounded-md border border-white/20 text-white text-sm font-sans font-semibold hover:bg-white/5"
export function PhoneButtons({ number, from }: { number: string; from: string | null }) {
  const [plan, setPlan] = useState<CallPlan | null>(null)
  const [handheld, setHandheld] = useState(false)
  const [note, setNote] = useState("")
  const [desktop, setDesktop] = useState<string | null>(null)
  useEffect(() => {
    let d: string | null = null
    try { d = window.localStorage.getItem(QUO_DESKTOP_KEY) } catch { d = null }
    setDesktop(d); setHandheld(isHandheld(navigator.userAgent))
    setPlan(callPlan(number, { quo: !!from, from, ua: navigator.userAgent, desktop: d }))
  }, [number, from])
  async function copy() {
    try { await navigator.clipboard.writeText(number); setNote(`Number copied. In Quo press Alt+C (Ctrl+C on a Mac), paste ${prettyNumber(number)} and call.`) }
    catch { setNote(`Type ${prettyNumber(number)} in Quo's dialer (Alt+C, or Ctrl+C on a Mac).`) }
  }
  function choose(v: string) {
    try { if (v) window.localStorage.setItem(QUO_DESKTOP_KEY, v); else window.localStorage.removeItem(QUO_DESKTOP_KEY) } catch { /* this computer keeps the default */ }
    setDesktop(v || null); setPlan(callPlan(number, { quo: !!from, from, ua: navigator.userAgent, desktop: v || null }))
  }
  const textHref = from && handheld ? quoMessage(number, from) : null
  // r44 port: never this device's own number. Until the shared number arrives from the hub, calls go through the hub's
  // browser phone (the Call in the browser button) and texts through the Send text box.
  if (!from) return <p className="text-xs font-mono text-white/50">The shared number has not arrived from the Almash hub yet: use Call in the browser and Send text.</p>
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <a className={BTN} href={plan?.href ?? `tel:${number}`} target={plan?.kind === "quo-web" ? "_blank" : undefined} rel={plan?.kind === "quo-web" ? "noopener noreferrer" : undefined} onClick={plan?.kind === "quo-web" ? copy : undefined}>Call {prettyNumber(number)}</a>
        {textHref && <a className={BTN} href={textHref}>Text</a>}
      </div>
      {from && !handheld && (
        <label className="flex items-center gap-2 text-xs font-mono text-white/50">
          <input type="checkbox" className="size-4 accent-red-600" checked={desktop === "app"} onChange={(e) => choose(e.target.checked ? "app" : "")} />
          This computer has the Quo desktop app set as its calling app
        </label>)}
      <p role="status" className={note ? "text-xs font-mono text-emerald-300" : "sr-only"}>{note}</p>
    </div>)
}
