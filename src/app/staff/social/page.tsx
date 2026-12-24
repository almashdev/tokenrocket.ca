import "@almash/kit/social/social.css"
import type { CSSProperties } from "react"
import { SocialPlanView, SOCIAL_INTRO, monthName, type SocialFormProps, type SocialPlan } from "@almash/kit/social"
import { BTN, BTN_QUIET, Notice } from "@/features/portal/ui"
import { SITE } from "@/lib/site-seo"
import { socialDecide } from "@/server/actions/staff"
import { door } from "@/server/staff-session"

export const metadata = { title: "Social calendar" }

// The monthly social content calendar (almash REQ-008), built once in the kit (REQ-078, kit social): drafts for every
// channel, planned on the 20th for the month ahead. Staff edit, write again, approve or set aside each one. Nothing is
// marked posted until it is approved, and TokenRocket posts nothing by itself: a person posts it.
// The kit's colours, set for the dark staff portal (contrast checked by axe in the e2e run).
const DARK = { "--sp-surface": "#070a10", "--sp-line": "#2a2f38", "--sp-muted": "#b8bcc4", "--sp-chip": "#1f2530", "--sp-good-bg": "#0b4a37", "--sp-info-bg": "#1b3270", "--sp-bad-bg": "#6b1d1d" } as CSSProperties

export default async function Social({ searchParams }: { searchParams: Promise<{ error?: string; done?: string; month?: string }> }) {
  const sp = await searchParams
  const p = await door<SocialPlan>("staff_read", "social", /^\d{4}-\d{2}(-\d{2})?$/.test(sp.month ?? "") ? { month: sp.month } : {})
  const back = `/staff/social?month=${p.month.slice(0, 7)}-01`
  function Form({ label, hidden, quiet, children }: SocialFormProps) {
    return (
      <form action={socialDecide} className="grid gap-2">
        <input type="hidden" name="id" value={hidden.id} /><input type="hidden" name="do" value={hidden.do} /><input type="hidden" name="back" value={back} />
        {children}
        <div><button data-bm={quiet ? "ghost" : "primary"} className={quiet ? BTN_QUIET : BTN}>{label}</button></div>
      </form>)
  }
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Social calendar, {monthName(p.month)}</h1>
    <Notice q={sp} />
    <p className="text-sm font-mono text-white/60">{SOCIAL_INTRO}</p>
    <div className="text-white" style={DARK}><SocialPlanView plan={p} origin={SITE.origin} monthHref={(m) => `/staff/social?month=${m}`} Form={Form} /></div>
  </>)
}
