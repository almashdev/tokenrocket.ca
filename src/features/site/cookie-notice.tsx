"use client"

import { useEffect, useState } from "react"
import { consentChoice } from "./beacon"

// The cookie notice: essential storage only until the visitor chooses. Both choices are one tap and equally easy.
// Its text is kept short and small on purpose: a long paragraph here becomes the page's largest paint and holds the home
// page LCP back (it was 3.8 s on a mid phone with the long text).
export function CookieNotice() {
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(consentChoice() === null) }, [])
  if (!open) return null
  const choose = (c: "analytics" | "essential") => { try { window.localStorage.setItem("tr_consent", c) } catch { /* private mode */ } setOpen(false) }
  return (
    <div role="dialog" aria-label="Cookie choices" className="fixed bottom-0 inset-x-0 z-[60] p-3 sm:p-4">
      <div className="mx-auto max-w-3xl rounded-xl border border-white/10 bg-[#0a1628] p-4 shadow-2xl flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="text-xs text-white/70 font-mono flex-1">Our own analytics, no ad trackers. Choose whether we may keep a visitor identifier in your browser. <a href="/privacy" className="underline hover:text-white">Privacy Policy</a></p>
        <div className="flex gap-2">
          <button onClick={() => choose("essential")} className="min-h-11 px-4 rounded-md border border-white/20 text-white text-sm font-sans font-semibold hover:bg-white/5">Essential only</button>
          <button data-bm="primary" onClick={() => choose("analytics")} className="min-h-11 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold">Accept analytics</button>
        </div>
      </div>
    </div>
  )
}
