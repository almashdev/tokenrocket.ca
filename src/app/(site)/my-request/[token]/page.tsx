import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage } from "@/features/site/inner-shell"
import { rpc } from "@/lib/db/repo"
import { options, site } from "@/lib/site"

export const metadata: Metadata = { title: "My request | TokenRocket", robots: { index: false, follow: false } }
interface Req { number: string; status: string; project_name: string; stage: string | null; budget_band: string | null; timeline: string | null; chain: string | null; services: string[]; created_at: string }
const STATUS: Record<string, string> = { new: "Received. A team member will reply by email.", reviewing: "In review. We are preparing our reply.", proposal: "A proposal has been sent. Check your email.", won: "Accepted. Welcome aboard.", lost: "Closed.", cancelled: "Closed." }

// The visitor's own enquiry, opened by the link in their confirmation email. Only what they sent and where it stands.
export default async function MyRequest({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const r = /^[0-9a-f]{64}$/.test(token) ? await rpc<Req | null>("my_request", { p_token: token }) : null
  const s = await site()
  const label = (key: string, id: string | null) => options(s, key).find((o) => o.id === id)?.label ?? id
  if (!r) return (
    <InnerPage title="This link has no request" crumbs={[["Home", "/"], ["My request"]]}>
      <p className="text-white/70 font-mono">The link may be incomplete. Open it again from your confirmation email, or <Link href="/contact" className="underline text-red-500">send a new enquiry</Link>.</p>
    </InnerPage>)
  const rows: Array<[string, string | null]> = [["Reference", r.number], ["Project", r.project_name], ["Stage", label("form.stages", r.stage)], ["Budget range", label("form.budget_bands", r.budget_band)], ["Chain", r.chain], ["Timeline", r.timeline], ["Services", r.services.join(", ") || null], ["Sent", new Date(r.created_at).toLocaleDateString("en-CA", { dateStyle: "long" })]]
  return (
    <InnerPage title={`Request ${r.number}`} kicker="My request" crumbs={[["Home", "/"], ["My request"]]}>
      <p className="text-lg text-white font-mono">{STATUS[r.status] ?? "Received."}</p>
      <dl className="grid sm:grid-cols-[12rem_1fr] gap-x-6 gap-y-3 font-mono text-sm">{rows.filter(([, v]) => v).map(([k, v]) => (<div key={k} className="contents"><dt className="text-white/50">{k}</dt><dd className="text-white/80">{v}</dd></div>))}</dl>
      <p className="text-white/60 font-mono text-sm">Need to change something? Reply to your confirmation email.</p>
    </InnerPage>)
}
