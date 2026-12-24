"use client"

import { AppleRelayNote } from "@almash/kit/forms/relay-note"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import Script from "next/script"
import { emitTrack } from "@almash/kit/track/emit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Option } from "@/lib/site-types"

export interface EnquiryFormProps {
  stages: Option[]; budgets: Option[]; chains: string[]; heardFrom: string[]
  services: Array<{ slug: string; title: string }>
  form: "home" | "contact" | "service"; serviceSlug?: string
  note: string; replyPromise: string; turnstileKey?: string; nonce?: string
  /** A saved draft opened from the continue email. */
  initial?: Record<string, unknown>
  /** The result of a planning tool that goes with the enquiry. The server works it out again from the inputs. */
  plan?: { tool: string; title: string; query: string }
}
type Status = "idle" | "sending" | "sent" | "error"
interface Turnstile { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void }
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile
const FIELD = "bg-white/5 border-white/20 text-white placeholder:text-white/50 font-mono h-11 md:text-sm"
const SELECT = "ef-select w-full h-11 px-3 rounded-md bg-[#0b0f1a] border border-white/20 text-white font-mono text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
const LABEL = "text-white/85 font-mono text-sm"
const EMPTY = { name: "", email: "", project_name: "", stage: "", budget_band: "", timeline: "", launch_date: "", chain: "", telegram: "", heard_from: "", message: "", website: "" }
type Key = keyof typeof EMPTY
const KEPT = "tr_enquiry"
const EMAIL = /^[^@\s,;<>()]+@[^@\s,;<>()]+\.[^@\s,;<>()]{2,}$/
const read = (k: string): string | undefined => { try { return window.localStorage.getItem(k) ?? window.sessionStorage.getItem(k) ?? undefined } catch { return undefined } }
/** What step one needs, with the words used in the message and beside the field. */
const NEEDED: Array<[Key, string, string]> = [["name", "your name", "Add your name."], ["email", "your email address", "Add your email address."], ["project_name", "the project name", "Add the project name."], ["stage", "the project stage", "Choose the stage."], ["budget_band", "the budget range", "Choose a range."]]
const wrong = (f: typeof EMPTY, k: Key): string => {
  const need = NEEDED.find(([x]) => x === k)
  if (need && !f[k].trim()) return need[2]
  return k === "email" && !EMAIL.test(f.email.trim()) ? "That does not look like an email address." : ""
}

// The enquiry form in two short steps: what we need to reply, then details a visitor may skip. Answers stay in this tab until
// they are sent, so a reload or another page of the site never loses them. It posts to /api/capture.
export function EnquiryForm(p: EnquiryFormProps) {
  const [f, setF] = useState<typeof EMPTY>(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, typeof p.initial?.[k] === "string" ? p.initial[k] : ""])) as typeof EMPTY)
  const [services, setServices] = useState<string[]>(Array.isArray(p.initial?.services) ? (p.initial.services as unknown[]).filter((x): x is string => typeof x === "string") : p.serviceSlug ? [p.serviceSlug] : [])
  const [step, setStep] = useState<1 | 2>(1)
  const [checked, setChecked] = useState<Partial<Record<Key, true>>>({})
  const [saved, setSaved] = useState<"" | "saving" | "sent">("")
  const [consent, setConsent] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [problem, setProblem] = useState("")
  const [number, setNumber] = useState("")
  const started = useRef(false), root = useRef<HTMLFormElement>(null), done = useRef<HTMLDivElement>(null), head = useRef<HTMLParagraphElement>(null)
  const box = useRef<HTMLDivElement>(null), widget = useRef(""), token = useRef("")

  // answers typed earlier in this tab fill the empty fields; a saved draft from the email link wins
  useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        const k = JSON.parse(window.sessionStorage.getItem(KEPT) ?? "null") as { f?: Record<string, unknown>; services?: unknown } | null
        if (!k?.f) return
        setF((now) => Object.fromEntries(Object.entries(now).map(([key, v]) => [key, v || (typeof k.f![key] === "string" && key !== "website" ? k.f![key] : "")])) as typeof EMPTY)
        if (Array.isArray(k.services)) setServices((now) => [...new Set([...now, ...(k.services as unknown[]).filter((x): x is string => typeof x === "string")])])
      } catch { /* private mode */ }
    })
  }, [])
  const keep = (next: typeof EMPTY, svc: string[]) => { try { window.sessionStorage.setItem(KEPT, JSON.stringify({ f: next, services: svc })) } catch { /* private mode */ } }
  const set = (k: Key) => (e: { target: { value: string } }) => {
    const next = { ...f, [k]: e.target.value }; setF(next); keep(next, services)
    if (!started.current) { started.current = true; emitTrack({ k: "form_started", d: { type: p.form } }) }
  }
  const pick = (slug: string, on: boolean) => { const next = on ? [...services, slug] : services.filter((x) => x !== slug); setServices(next); keep(f, next) }
  const err = (k: Key) => (checked[k] ? wrong(f, k) : "")
  const check = (k: Key) => () => { if (f[k].trim()) setChecked((c) => ({ ...c, [k]: true })) }
  const aria = (k: Key, id: string) => ({ id, name: k, value: f[k], onChange: set(k), onBlur: check(k), required: true, "aria-required": true, "aria-invalid": !!err(k), "aria-describedby": err(k) ? `${id}-bad` : undefined })
  const bad = (k: Key, id: string): ReactNode => err(k) && <p id={`${id}-bad`} className="ef-bad font-mono">{err(k)}</p>

  function stepOneReady(): boolean {
    const missing = NEEDED.filter(([k]) => !f[k].trim()).map(([, w]) => w), badEmail = !!f.email.trim() && !!wrong(f, "email")
    if (!missing.length && !badEmail) return true
    setChecked(Object.fromEntries(NEEDED.map(([k]) => [k, true])))
    setProblem([missing.length ? `Still needed: ${missing.join(", ")}.` : "", badEmail ? "Check the email address." : ""].filter(Boolean).join(" ")); setStatus("error"); setStep(1)
    const first = NEEDED.find(([k]) => wrong(f, k))![0]
    window.setTimeout(() => (root.current?.elements.namedItem(first) as HTMLElement | null)?.focus(), 0)
    return false
  }
  const show = (n: 1 | 2) => { setStep(n); setProblem(""); setStatus("idle"); window.setTimeout(() => { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: "center" }) }, 0) }

  // after the message has replaced the form: the page is now much shorter, so bring the reference into view
  useEffect(() => { if (status === "sent") { done.current?.focus({ preventScroll: true }); done.current?.scrollIntoView({ block: "center", behavior: "instant" }) } }, [status])

  // the bot check is drawn by hand: the widget must also appear after moving between pages, and each answer works once
  const draw = useCallback(() => {
    const t = turnstile()
    if (!t || !box.current || widget.current) return
    widget.current = t.render(box.current, { sitekey: p.turnstileKey, theme: "dark", callback: (x: string) => { token.current = x }, "expired-callback": () => { token.current = "" } })
  }, [p.turnstileKey])
  useEffect(() => () => { if (widget.current) { try { turnstile()?.remove(widget.current) } catch { /* already gone */ } widget.current = "" } }, [])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!stepOneReady()) return
    if (step === 1) { show(2); emitTrack({ k: "step", d: { step: "enquiry_details" } }); return }
    setStatus("sending"); setProblem("")
    const fail = (m: string) => { setProblem(m); setStatus("error"); token.current = ""; if (widget.current) turnstile()?.reset(widget.current) }
    try {
      const res = await fetch("/api/capture", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...f, services, plan: p.plan && { tool: p.plan.tool, query: p.plan.query }, consent_marketing: consent, form: p.form, service_slug: p.serviceSlug, turnstile: token.current || undefined, visitor: read("tr_vid"), sid: read("tr_sid"), path: window.location.pathname, referrer: document.referrer.slice(0, 300) }) })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; number?: string }
      if (!res.ok || !j.ok) { fail(j.message ?? "Something went wrong. Your answers are still here: try again."); return }
      setNumber(j.number ?? ""); setStatus("sent"); emitTrack({ k: "step", d: { step: "enquiry_sent" } })
      try { window.sessionStorage.removeItem(KEPT) } catch { /* private mode */ }
    } catch { fail("We could not reach the server. Your answers are still here: check your connection and try again.") }
  }

  // Save and finish later: keeps the answers so far and emails a link to the address typed above.
  async function saveForLater() {
    if (!f.email.trim()) { setProblem("Add your email address first, so we know where to send the link."); setStatus("error"); return }
    setSaved("saving"); setProblem("")
    try {
      const res = await fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, services, plan: p.plan && { tool: p.plan.tool, query: p.plan.query }, service_slug: p.serviceSlug }) })
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      if (res.ok && j.ok) { setSaved("sent"); setStatus("idle") } else { setSaved(""); setProblem(j.message ?? "We could not save your answers. They are still here: try again."); setStatus("error") }
    } catch { setSaved(""); setProblem("We could not reach the server. Your answers are still here: check your connection and try again."); setStatus("error") }
  }

  if (status === "sent") {
    return (
      <div ref={done} tabIndex={-1} role="status" className="lg:col-span-3 p-6 rounded-xl bg-white/[0.04] border border-red-600/40 space-y-4 outline-none">
        <p className="text-xl font-sans font-bold text-white">Sent! We{"'"}ll be in touch.</p>
        <p className="text-white/80 font-mono text-sm leading-relaxed">{number && number !== "TR-0" ? <>Your reference is <strong className="text-white">{number}</strong>. </> : ""}We have emailed you a confirmation with a link to view your request. If it is not there in a few minutes, look in your spam folder.</p>
        <div className="space-y-2"><p className="font-sans font-bold text-white">What happens next</p>
          <ol className="list-decimal pl-5 space-y-1 text-sm text-white/80 font-mono leading-relaxed">
            <li>A person from our team reads it and replies by email {p.replyPromise}.</li>
            <li>We ask what we still need to know, then send one written proposal with the work, the milestones and the price.</li>
            <li>Nothing starts and nothing is owed until you sign it online.</li>
          </ol></div>
        <p className="text-sm font-mono text-white/80">While you wait: <Link href="/how-we-work" className="underline text-white">how a project works</Link> or the <Link href="/tools" className="underline text-white">free planning tools</Link>.</p>
      </div>
    )
  }
  return (
    <form ref={root} onSubmit={send} noValidate className="ef-form lg:col-span-3 space-y-5" aria-describedby="enquiry-problem">
      {p.plan && <p className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-white/85">Your plan goes with this enquiry: <strong className="text-white">{p.plan.title}</strong></p>}
      <ol className="ef-steps" aria-hidden="true"><li data-on="true">1. You and the project</li><li data-on={step === 2}>2. Details (optional)</li></ol>
      <p ref={head} tabIndex={-1} className="text-sm font-mono text-white/70 outline-none">{step === 1 ? "Step 1 of 2. Five answers, about a minute." : "Step 2 of 2. Skip anything you do not know yet. It helps us send a better first reply."}</p>
      <div hidden={step !== 1} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label htmlFor="name" className={LABEL}>Name</Label>
            <Input {...aria("name", "name")} autoComplete="name" className={FIELD} placeholder="Your name" maxLength={120} />{bad("name", "name")}</div>
          <div className="space-y-2"><Label htmlFor="email" className={LABEL}>Email</Label>
            <Input {...aria("email", "email")} type="email" inputMode="email" autoComplete="email" className={FIELD} placeholder="you@project.xyz" maxLength={254} />{bad("email", "email")}<AppleRelayNote inputId="email" className="text-xs text-white/70 font-mono" /></div>
        </div>
        <div className="space-y-2"><Label htmlFor="projectName" className={LABEL}>Project Name</Label>
          <Input {...aria("project_name", "projectName")} autoComplete="organization" className={FIELD} placeholder="Your project name" maxLength={120} />{bad("project_name", "projectName")}</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label htmlFor="projectStage" className={LABEL}>Project Stage</Label>
            <select {...aria("stage", "projectStage")} className={SELECT}><option value="">Select stage</option>{p.stages.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>{bad("stage", "projectStage")}</div>
          <div className="space-y-2"><Label htmlFor="budget" className={LABEL}>Budget Range</Label>
            <select {...aria("budget_band", "budget")} className={SELECT}><option value="">Select budget</option>{p.budgets.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>{bad("budget_band", "budget")}</div>
        </div>
      </div>
      <div hidden={step !== 2} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="message" className={LABEL}>Message</Label>
          <textarea id="message" name="message" value={f.message} onChange={set("message")} rows={4} maxLength={4000} className="w-full px-3 py-2 rounded-md bg-white/5 border border-white/20 text-white placeholder:text-white/50 font-mono text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-red-500" placeholder="Tell us about your project..." /></div>
        {p.services.length > 0 && (
          <fieldset className="space-y-2"><legend className={LABEL}>Services you want help with (optional)</legend>
            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
              {p.services.map((s) => (
                <label key={s.slug} className="flex items-center gap-3 text-sm text-white/80 font-mono min-h-11 sm:min-h-9">
                  <input type="checkbox" className="size-5 shrink-0 accent-red-600" checked={services.includes(s.slug)} onChange={(e) => pick(s.slug, e.target.checked)} />{s.title}
                </label>))}
            </div></fieldset>)}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2"><Label htmlFor="chain" className={LABEL}>Chain (optional)</Label>
            <select id="chain" name="chain" value={f.chain} onChange={set("chain")} className={SELECT}><option value="">Select chain</option>{p.chains.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="launchDate" className={LABEL}>Launch date (optional)</Label>
            <Input id="launchDate" name="launch_date" type="date" value={f.launch_date} onChange={set("launch_date")} className={`${FIELD} [color-scheme:dark]`} /></div>
          <div className="space-y-2"><Label htmlFor="timeline" className={LABEL}>Timeline (optional)</Label>
            <Input id="timeline" name="timeline" value={f.timeline} onChange={set("timeline")} className={FIELD} placeholder="When do you need to launch?" maxLength={200} /></div>
          <div className="space-y-2"><Label htmlFor="telegram" className={LABEL}>Telegram handle (optional)</Label>
            <Input id="telegram" name="telegram" value={f.telegram} onChange={set("telegram")} className={FIELD} placeholder="@yourhandle" maxLength={64} /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="heardFrom" className={LABEL}>How did you hear about us? (optional)</Label>
            <select id="heardFrom" name="heard_from" value={f.heard_from} onChange={set("heard_from")} className={SELECT}><option value="">Select one</option>{p.heardFrom.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
        </div>
        <label className="flex items-start gap-3 text-sm text-white/75 font-mono">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-red-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Email me TokenRocket news and guides. You can unsubscribe in one click at any time.</span>
        </label>
        {p.turnstileKey && step === 2 && <Script id="cf-turnstile-js" src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" nonce={p.nonce} onReady={draw} />}
        {p.turnstileKey && <div ref={box} />}
      </div>
      <div className="hidden" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" name="website" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></label></div>
      <div className="flex flex-col-reverse sm:flex-row gap-3">
        {step === 2 && <Button type="button" variant="outline" size="lg" onClick={() => show(1)} className="h-12 px-6 text-base border-white/25 text-white hover:bg-white/5 font-sans font-semibold">Back</Button>}
        <Button type="submit" size="lg" disabled={status === "sending"} aria-busy={status === "sending"} title={status === "sending" ? "One moment: this is still working." : undefined} className="h-12 w-full sm:w-auto sm:flex-1 bg-red-600 hover:bg-red-700 text-white font-sans font-semibold text-base shadow-lg shadow-red-600/25 disabled:opacity-70">
          {step === 1 ? "Continue" : status === "sending" ? "Sending..." : "Start a Project"}
        </Button>
      </div>
      <p id="enquiry-problem" role="alert" className={problem ? "text-sm text-red-300 font-mono" : "sr-only"}>{problem}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" onClick={saveForLater} disabled={saved === "saving"} title={saved === "saving" ? "One moment: this is still working." : undefined} className="min-h-11 text-sm font-mono text-white/75 underline underline-offset-4 hover:text-white disabled:opacity-60">{saved === "saving" ? "Saving..." : "Save and finish later"}</button>
        {saved === "sent" && <span role="status" className="text-sm font-mono text-emerald-300">Saved. We emailed you a link to pick this up again.</span>}
      </div>
      <noscript><p className="text-sm font-mono text-white/85">This form needs JavaScript. You can also write to us by email or on Telegram.</p></noscript>
      <p className="text-xs text-white/65 font-mono leading-relaxed">{p.note} See our <a href="/privacy" className="underline hover:text-white">Privacy Policy</a>.</p>
    </form>
  )
}
