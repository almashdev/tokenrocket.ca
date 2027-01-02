"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { BEAT_MS } from "@almash/kit/live-map"
import { takeWaitingTracks, type TrackDetail } from "@almash/kit/track/emit"

// The first-party beacon: page views, contact and call-to-action clicks, form starts. Nothing a visitor types is sent.
// Events are stored only after the visitor accepts analytics; before that only an anonymous visit is counted, with an
// identifier that lasts for the tab. While the page is on screen it says so every 45 seconds, for the staff's live map.
// No third party receives anything.
type Ev = { k: string; path: string; d?: Record<string, string> }
const uuid = () => crypto.randomUUID()
const store = (persist: boolean): Storage => (persist ? window.localStorage : window.sessionStorage)
// a browser that keeps nothing is one visitor for as long as the page is open
let kept: { sid: string; vid: string } | null = null
function ids(persist: boolean): { sid: string; vid: string } {
  try {
    let sid = window.sessionStorage.getItem("tr_sid"); if (!sid) { sid = uuid(); window.sessionStorage.setItem("tr_sid", sid) }
    let vid = store(persist).getItem("tr_vid"); if (!vid) { vid = window.sessionStorage.getItem("tr_vid") ?? uuid(); store(persist).setItem("tr_vid", vid) }
    return { sid, vid }
  } catch { return (kept ??= { sid: uuid(), vid: uuid() }) }
}
export const consentChoice = (): "analytics" | "essential" | null => { try { const c = window.localStorage.getItem("tr_consent"); return c === "analytics" || c === "essential" ? c : null } catch { return null } }

let queue: Ev[] = []
function flush(end = false) {
  if (!queue.length && !end) return
  const consent = consentChoice() === "analytics" ? "analytics" : "essential"
  const q = new URLSearchParams(window.location.search)
  const utm: Record<string, string> = {}
  for (const k of ["source", "medium", "campaign", "term", "content"]) { const v = q.get(`utm_${k}`); if (v) utm[k] = v.slice(0, 120) }
  let ref = ""; try { ref = document.referrer && new URL(document.referrer).host !== window.location.host ? new URL(document.referrer).host : "" } catch { /* no referrer */ }
  const body = JSON.stringify({ ...ids(consent === "analytics"), consent, ref, landing: window.location.pathname, utm, events: queue, ...(end ? { end: "1" } : {}) })
  queue = []
  post(body)
}
function post(body: string) {
  if (window.location.pathname.startsWith("/staff/")) return   // staff who look at a proposal as the client will: no visit
  try { if (!navigator.sendBeacon?.("/api/t", new Blob([body], { type: "application/json" }))) void fetch("/api/t", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }) } catch { /* never break the page */ }
}
/** Still here: nothing but the visit's ids and the page. */
const beat = () => { if (document.visibilityState === "visible") post(JSON.stringify({ beat: 1, ...ids(consentChoice() === "analytics"), path: window.location.pathname })) }
const push = (e: TrackDetail) => { queue.push({ k: e.k, path: window.location.pathname, d: e.d }); if (queue.length >= 10) flush() }

export function Beacon() {
  const pathname = usePathname()
  useEffect(() => {
    for (const e of takeWaitingTracks()) push(e)
    const onTrack = (e: Event) => push((e as CustomEvent<TrackDetail>).detail)
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a,button") as HTMLAnchorElement | null
      if (!a) return
      const href = a.getAttribute("href") ?? ""
      if (/^(mailto:|tel:|sms:)/.test(href) || /^https:\/\/t\.me\//.test(href)) push({ k: "contact_click", d: { via: href.startsWith("https") ? "telegram" : href.split(":")[0]! } })
      else if (a.dataset.track === "cta") push({ k: "cta_click" })
    }
    const onHide = () => { if (document.visibilityState === "hidden") flush(); else beat() }
    const onHere = (e: PageTransitionEvent) => { if (e.persisted) beat() }
    const onLeave = () => flush(true)
    const onError = (e: ErrorEvent) => { try { void fetch("/api/client-error", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ path: window.location.pathname, message: String(e.message).slice(0, 300), stack: String((e.error as Error | null)?.stack ?? "").slice(0, 2000) }) }) } catch { /* nothing */ } }
    const timer = window.setInterval(() => flush(), 15000), beats = window.setInterval(beat, BEAT_MS)
    window.addEventListener("almash:track", onTrack); document.addEventListener("click", onClick); document.addEventListener("visibilitychange", onHide)
    window.addEventListener("pagehide", onLeave); window.addEventListener("pageshow", onHere); window.addEventListener("error", onError)
    return () => { window.clearInterval(timer); window.clearInterval(beats); window.removeEventListener("pagehide", onLeave); window.removeEventListener("pageshow", onHere); window.removeEventListener("almash:track", onTrack); document.removeEventListener("click", onClick); document.removeEventListener("visibilitychange", onHide); window.removeEventListener("error", onError) }
  }, [])
  useEffect(() => { push({ k: "page_view" }); const t = window.setTimeout(() => flush(), 1500); return () => window.clearTimeout(t) }, [pathname])
  return null
}
