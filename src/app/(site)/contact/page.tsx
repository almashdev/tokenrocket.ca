import type { Metadata } from "next"
import { Send } from "lucide-react"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { PriceFrom, TrustFacts } from "@/features/site/ui"
import { planFrom, planOf } from "@/features/tools/plan"
import { pageInfo } from "@/lib/pages"
import { rpc } from "@/lib/db/repo"
import { currentClient } from "@/server/client-session"
import { viewing } from "@/server/view-as"
import { list, setting, site, telegramUrl } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

const info = pageInfo("/contact")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/contact" })

// /contact?continue=<token> opens a draft saved with "Save and finish later" (the link from the enquiry_continue email).
// /contact?plan=<tool>&inputs=<its query> brings a planning tool's result (REQ-029). ?service= and ?chain= choose those answers.
export default async function Contact({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await site(), q = await searchParams
  const one = (k: string) => (typeof q[k] === "string" ? q[k] : undefined)
  const token = one("continue")
  const draft = token && /^[0-9a-f]{64}$/.test(token) ? await rpc<Record<string, unknown> | null>("draft_read", { p_token: token }).catch(() => null) : null
  const me = draft || await viewing() ? null : await currentClient().catch(() => null)   // a signed-in client does not type their name and email again
  const plan = planFrom(one("plan"), one("inputs")) ?? planOf(draft?.plan)
  const slug = typeof draft?.service_slug === "string" ? draft.service_slug : s.services.find((v) => v.slug === one("service"))?.slug
  const chain = list(s, "form.chains").find((c) => c === one("chain"))
  const tg = telegramUrl(s), desk = setting(s, "contact.desk_email")
  return (
    <InnerPage title="Ready to Launch Properly?" kicker="Contact" crumbs={[["Home", "/"], ["Start a project"]]}>
      <JsonLd json={pageGraph({ path: "/contact", trail: [["Home", "/"], ["Start a project"]] })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">Let{"'"}s talk about your project. Fill out the form and we{"'"}ll get back to you {setting(s, "contact.reply_promise")}.</p>
      <div className="grid lg:grid-cols-5 gap-10 lg:gap-12 items-start">
        <div id="contact" className="lg:col-span-3 grid gap-4 min-w-0">
          {token && <p role="status" className="rounded-md border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-mono text-white/80">{draft ? "Welcome back. Your saved answers are in the form below." : "That link has expired or was already used up. Please fill in the form again."}</p>}
          <EnquiryForm {...formProps(s, "contact", slug, draft ?? { ...(me && { name: me.name, email: me.email }), ...(chain && { chain }) }, plan)} />
        </div>
        <div className="lg:col-span-2 space-y-5 min-w-0">
          <PriceFrom s={s} />
          <TrustFacts s={s} className="grid-cols-1" />
          <div className="font-mono text-sm text-white/75 space-y-1">
            <p className="font-sans font-bold text-base text-white">Rather write to us?</p>
            {tg && <a href={tg} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 min-h-11 hover:text-red-400"><Send className="w-5 h-5" aria-hidden="true" />Message us on Telegram</a>}
            {desk && <p>Email <a href={`mailto:${desk}`} className="underline hover:text-red-400">{desk}</a></p>}
          </div>
        </div>
      </div>
    </InnerPage>
  )
}
