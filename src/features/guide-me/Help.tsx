"use client"
import "@almash/kit/guide-me/guide-me.css"
import { GuideMe } from "@almash/kit/guide-me/coach"
import { FLOWS } from "./flows"

// Guide me (0040, as the Almash site has it): in the staff header for each role's workflows, and in the client portal for
// theirs (the run is kept for the signed-in person by /api/guide-me).
const BASES = [""]
const QUIET = "text-sm font-mono text-white/70 hover:text-white underline transition-colors duration-200"
export function StaffGuide({ role }: { role: string }) {
  return <GuideMe flows={FLOWS} portal="staff" admin={role === "admin"} functions={[role]} bases={BASES} buttonClass={QUIET} quietClass={QUIET} />
}
export function ClientGuide() {
  return <GuideMe flows={FLOWS} portal="account" people="client" bases={BASES} endpoint="/api/guide-me?as=client" buttonClass="inline-flex items-center gap-2 min-h-11 px-5 rounded-md border border-white/20 text-white text-sm font-sans font-semibold hover:bg-white/5" quietClass="underline text-red-400 font-mono text-sm" />
}
