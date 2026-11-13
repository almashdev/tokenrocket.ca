"use client"

import { useRef, useState } from "react"
import Script from "next/script"
import { emitTrack } from "@/lib/track-local/emit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Option } from "@/lib/site-types"

export interface EnquiryFormProps {
  stages: Option[]; budgets: Option[]; chains: string[]; heardFrom: string[]
  services: Array<{ slug: string; title: string }>
  form: "home" | "contact" | "service"; serviceSlug?: string
  note: string; turnstileKey?: string; nonce?: string
}
type Status = "idle" | "sending" | "sent" | "error"
const FIELD = "bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono h-11"
const SELECT = "w-full h-11 px-3 rounded-md bg-white/5 border border-white/10 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
const LABEL = "text-white/80 font-mono text-sm"
const read = (k: string): string | undefined => { try { return window.localStorage.getItem(k) ?? window.sessionStorage.getItem(k) ?? undefined } catch { return undefined } }

// The enquiry form: the existing "Start a Project" fields and copy, plus chain, services, Telegram and consent. It
// posts to /api/capture. When it cannot send it says what is missing beside the button and keeps what was typed.
export function EnquiryForm(p: EnquiryFormProps) {
  const [f, setF] = useState({ name: "", email: "", project_name: "", stage: "", budget_band: "", timeline: "", launch_date: "", chain: "", telegram: "", heard_from: "", message: "", website: "" })
  const [services, setServices] = useState<string[]>(p.serviceSlug ? [p.serviceSlug] : [])
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [problem, setProblem] = useState<string>("")
  const [number, setNumber] = useState("")
  const started = useRef(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); if (!started.current) { started.current = true; emitTrack({ k: "form_started", d: { type: p.form } }) } }

  const missing = [!f.name.trim() && "your name", !f.email.trim() && "your email address", !f.project_name.trim() && "the project name", !f.stage && "the project stage", !f.budget_band && "the budget range"].filter(Boolean) as string[]

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (missing.length) { setProblem(`Still needed: ${missing.join(", ")}.`); setStatus("error"); return }
    setStatus("sending"); setProblem("")
    const turnstile = (document.querySelector('[name="cf-turnstile-response"]') as HTMLInputElement | null)?.value
    try {
      const res = await fetch("/api/capture", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...f, services, consent_marketing: consent, form: p.form, service_slug: p.serviceSlug, turnstile, visitor: read("tr_vid"), sid: read("tr_sid"), path: window.location.pathname, referrer: document.referrer.slice(0, 300) }) })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; number?: string }
      if (res.ok && j.ok) { setNumber(j.number ?? ""); setStatus("sent"); emitTrack({ k: "step", d: { step: "enquiry_sent" } }) }
      else { setProblem(j.message ?? "Something went wrong. Your answers are still here: try again."); setStatus("error") }
    } catch { setProblem("We could not reach the server. Your answers are still here: check your connection and try again."); setStatus("error") }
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
          <Input id="email" name="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} className={FIELD} placeholder="you@project.xyz" required aria-required="true" maxLength={254} /></div>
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
      <Button type="submit" size="lg" disabled={status === "sending"} className="w-full bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white font-sans font-semibold py-4 text-base sm:py-6 sm:text-lg shadow-lg shadow-red-600/25 disabled:opacity-70">
        {status === "sending" ? "Sending..." : "Start a Project"}
      </Button>
      <p id="enquiry-problem" role="alert" className={problem ? "text-sm text-red-400 font-mono" : "sr-only"}>{problem}</p>
      <p className="text-xs text-white/40 font-mono">{p.note} See our <a href="/privacy" className="underline hover:text-white/70">Privacy Policy</a>.</p>
    </form>
  )
}
