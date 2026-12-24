"use client"

import { AppleRelayNote } from "@almash/kit/forms/relay-note"
import { useRef, useState } from "react"
import Script from "next/script"
import { emitTrack } from "@almash/kit/track/emit"
import { useKept } from "@almash/kit/forms/keep"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Option } from "@/lib/site-types"

export interface EnquiryFormProps {
  stages: Option[]; budgets: Option[]; chains: string[]; heardFrom: string[]
  services: Array<{ slug: string; title: string }>
  form: "home" | "contact" | "service"; serviceSlug?: string
  note: string; turnstileKey?: string; nonce?: string
  /** A saved draft opened from the continue email. */
  initial?: Record<string, unknown>
}
type Status = "idle" | "sending" | "sent" | "error"
const FIELD = "bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono h-11"
const SELECT = "w-full h-11 px-3 rounded-md bg-white/5 border border-white/10 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
const LABEL = "text-white/80 font-mono text-sm"
const read = (k: string): string | undefined => { try { return window.localStorage.getItem(k) ?? window.sessionStorage.getItem(k) ?? undefined } catch { return undefined } }

// The enquiry form: the existing "Start a Project" fields and copy, plus chain, services, Telegram and consent. It
// posts to /api/capture. When it cannot send it says what is missing beside the button and keeps what was typed.
export function EnquiryForm(p: EnquiryFormProps) {
  const init = (k: string): string => { const v = p.initial?.[k]; return typeof v === "string" ? v : "" }
  const [f, setF, forget] = useKept("enquiry", { name: init("name"), email: init("email"), project_name: init("project_name"), stage: init("stage"), budget_band: init("budget_band"), timeline: init("timeline"), launch_date: init("launch_date"), chain: init("chain"), telegram: init("telegram"), heard_from: init("heard_from"), message: init("message"), website: "" })
  const [services, setServices, forgetServices] = useKept<string[]>(`enquiry-services${p.serviceSlug ? `-${p.serviceSlug}` : ""}`, Array.isArray(p.initial?.services) ? (p.initial.services as unknown[]).filter((x): x is string => typeof x === "string") : p.serviceSlug ? [p.serviceSlug] : [])
  const [saved, setSaved] = useState<"" | "saving" | "sent">("")
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [problem, setProblem] = useState<string>("")
  const [number, setNumber] = useState("")
  const started = useRef(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); if (!started.current) { started.current = true; emitTrack({ k: "form_started", d: { type: p.form } }) } }

  const missing = [!f.name.trim() && "your name", !f.email.trim() && "your email address", !f.project_name.trim() && "the project name", !f.stage && "the project stage", !f.budget_band && "the budget range"].filter(Boolean) as string[]

  // a check token works once: after a failed send the next try needs a new one
  const failed = (message: string) => { setProblem(message); setStatus("error"); (window as unknown as { turnstile?: { reset(): void } }).turnstile?.reset() }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (missing.length) { setProblem(`Still needed: ${missing.join(", ")}.`); setStatus("error"); return }
    setStatus("sending"); setProblem("")
    const turnstile = (document.querySelector('[name="cf-turnstile-response"]') as HTMLInputElement | null)?.value
    try {
      const res = await fetch("/api/capture", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...f, services, consent_marketing: consent, form: p.form, service_slug: p.serviceSlug, turnstile, visitor: read("tr_vid"), sid: read("tr_sid"), path: window.location.pathname, referrer: document.referrer.slice(0, 300) }) })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; number?: string }
      if (res.ok && j.ok) { forget(); forgetServices(); setNumber(j.number ?? ""); setStatus("sent"); emitTrack({ k: "step", d: { step: "enquiry_sent" } }) }
      else failed(j.message ?? "Something went wrong. Your answers are still here: try again.")
    } catch { failed("We could not reach the server. Your answers are still here: check your connection and try again.") }
  }

  // Save and finish later: keeps the answers so far and emails a link to the address typed above.
  async function saveForLater() {
    if (!f.email.trim()) { setProblem("Add your email address first, so we know where to send the link."); setStatus("error"); return }
    setSaved("saving"); setProblem("")
    try {
      const res = await fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, services, service_slug: p.serviceSlug }) })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      if (res.ok && j.ok) { setSaved("sent"); setStatus("idle") } else { setSaved(""); setProblem(j.message ?? "We could not save your answers. They are still here: try again."); setStatus("error") }
    } catch { setSaved(""); setProblem("We could not reach the server. Your answers are still here: check your connection and try again."); setStatus("error") }
  }

  if (status === "sent") {
    return (
      <div role="status" className="lg:col-span-3 p-6 rounded-xl bg-white/[0.03] border border-red-600/30 space-y-3">
        <p className="text-xl font-sans font-bold text-white">Sent! We{"'"}ll be in touch.</p>
        <p className="text-white/70 font-mono text-sm">{number && number !== "TR-0" ? `Your reference is ${number}. ` : ""}We have emailed you a confirmation with a link to view your request.</p>
      </div>
    )
  }
  return (
    <form onSubmit={send} noValidate className="lg:col-span-3 space-y-4" aria-describedby="enquiry-problem">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label htmlFor="name" className={LABEL}>Name</Label>
          <Input id="name" name="name" autoComplete="name" value={f.name} onChange={set("name")} className={FIELD} placeholder="Your name" required aria-required="true" maxLength={120} /></div>
        <div className="space-y-2"><Label htmlFor="email" className={LABEL}>Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} className={FIELD} placeholder="you@project.xyz" required aria-required="true" maxLength={254} /><AppleRelayNote inputId="email" className="text-xs text-white/60 font-mono" /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="projectName" className={LABEL}>Project Name</Label>
        <Input id="projectName" name="project_name" value={f.project_name} onChange={set("project_name")} className={FIELD} placeholder="Your project name" required aria-required="true" maxLength={120} /></div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label htmlFor="projectStage" className={LABEL}>Project Stage</Label>
          <select id="projectStage" name="stage" value={f.stage} onChange={set("stage")} className={SELECT} required aria-required="true">
            <option value="" className="bg-gray-900">Select stage</option>
            {p.stages.map((o) => <option key={o.id} value={o.id} className="bg-gray-900">{o.label}</option>)}
          </select></div>
        <div className="space-y-2"><Label htmlFor="budget" className={LABEL}>Budget Range</Label>
          <select id="budget" name="budget_band" value={f.budget_band} onChange={set("budget_band")} className={SELECT} required aria-required="true">
            <option value="" className="bg-gray-900">Select budget</option>
            {p.budgets.map((o) => <option key={o.id} value={o.id} className="bg-gray-900">{o.label}</option>)}
          </select></div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label htmlFor="chain" className={LABEL}>Chain (optional)</Label>
          <select id="chain" name="chain" value={f.chain} onChange={set("chain")} className={SELECT}>
            <option value="" className="bg-gray-900">Select chain</option>
            {p.chains.map((c) => <option key={c} value={c} className="bg-gray-900">{c}</option>)}
          </select></div>
        <div className="space-y-2"><Label htmlFor="launchDate" className={LABEL}>Launch date (optional)</Label>
          <Input id="launchDate" name="launch_date" type="date" value={f.launch_date} onChange={set("launch_date")} className={FIELD} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="timeline" className={LABEL}>Timeline</Label>
        <Input id="timeline" name="timeline" value={f.timeline} onChange={set("timeline")} className={FIELD} placeholder="When do you need to launch?" maxLength={200} /></div>
      {p.services.length > 0 && (
        <fieldset className="space-y-2"><legend className={LABEL}>Services you want help with (optional)</legend>
          <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
            {p.services.map((s) => (
              <label key={s.slug} className="flex items-center gap-2 text-sm text-white/70 font-mono min-h-9">
                <input type="checkbox" className="size-4 accent-red-600" checked={services.includes(s.slug)} onChange={(e) => setServices(e.target.checked ? [...services, s.slug] : services.filter((x) => x !== s.slug))} />{s.title}
              </label>))}
          </div></fieldset>)}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label htmlFor="telegram" className={LABEL}>Telegram handle (optional)</Label>
          <Input id="telegram" name="telegram" value={f.telegram} onChange={set("telegram")} className={FIELD} placeholder="@yourhandle" maxLength={64} /></div>
        <div className="space-y-2"><Label htmlFor="heardFrom" className={LABEL}>How did you hear about us? (optional)</Label>
          <select id="heardFrom" name="heard_from" value={f.heard_from} onChange={set("heard_from")} className={SELECT}>
            <option value="" className="bg-gray-900">Select one</option>
            {p.heardFrom.map((c) => <option key={c} value={c} className="bg-gray-900">{c}</option>)}
          </select></div>
      </div>
      <div className="space-y-2"><Label htmlFor="message" className={LABEL}>Message</Label>
        <textarea id="message" name="message" value={f.message} onChange={set("message")} rows={4} maxLength={4000} className="w-full px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white placeholder:text-white/30 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600 resize-none" placeholder="Tell us about your project..." /></div>
      <div className="hidden" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" name="website" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label></div>
      <label className="flex items-start gap-2 text-sm text-white/60 font-mono">
        <input type="checkbox" className="mt-1 size-4 accent-red-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Email me TokenRocket news and guides. You can unsubscribe in one click at any time.</span>
      </label>
      {p.turnstileKey && (<><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" nonce={p.nonce} /><div className="cf-turnstile" data-sitekey={p.turnstileKey} data-theme="dark" /></>)}
      <Button type="submit" size="lg" disabled={status === "sending"} title={status === "sending" ? 'One moment: this is still working.' : undefined} className="w-full bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white font-sans font-semibold py-4 text-base sm:py-6 sm:text-lg shadow-lg shadow-red-600/25 disabled:opacity-70">
        {status === "sending" ? "Sending..." : "Start a Project"}
      </Button>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" onClick={saveForLater} disabled={saved === "saving"} title={saved === "saving" ? 'One moment: this is still working.' : undefined} className="min-h-11 text-sm font-mono text-white/70 underline underline-offset-4 hover:text-white disabled:opacity-60">{saved === "saving" ? "Saving..." : "Save and finish later"}</button>
        {saved === "sent" && <span role="status" className="text-sm font-mono text-emerald-300">Saved. We emailed you a link to pick this up again.</span>}
      </div>
      <p id="enquiry-problem" role="alert" className={problem ? "text-sm text-red-400 font-mono" : "sr-only"}>{problem}</p>
      <p className="text-xs text-white/60 font-mono">{p.note} See our <a href="/privacy" className="underline hover:text-white/70">Privacy Policy</a>.</p>
    </form>
  )
}
