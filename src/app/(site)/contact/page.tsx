import type { Metadata } from "next"
import { Send } from "lucide-react"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { pageInfo } from "@/lib/pages"
import { rpc } from "@/lib/db/repo"
import { setting, site, telegramUrl } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

const info = pageInfo("/contact")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/contact" })

// /contact?continue=<token> opens a draft saved with "Save and finish later" (the link from the enquiry_continue email).
export default async function Contact({ searchParams }: { searchParams: Promise<{ continue?: string }> }) {
  const s = await site()
  const token = (await searchParams).continue
  const draft = typeof token === "string" && /^[0-9a-f]{64}$/.test(token) ? await rpc<Record<string, unknown> | null>("draft_read", { p_token: token }).catch(() => null) : null
  const tg = telegramUrl(s), desk = setting(s, "contact.desk_email")
  return (
    <InnerPage title="Ready to Launch Properly?" kicker="Contact" crumbs={[["Home", "/"], ["Start a project"]]}>
      <JsonLd json={pageGraph({ path: "/contact", trail: [["Home", "/"], ["Start a project"]] })} />
      <div className="grid lg:grid-cols-5 gap-6 lg:gap-12">
        <div className="lg:col-span-2 space-y-6">
          <p className="text-white/60 font-mono leading-relaxed">Let{"'"}s talk about your project. Fill out the form and we{"'"}ll get back to you {setting(s, "contact.reply_promise")}.</p>
          {tg && <a href={tg} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-white/60 hover:text-red-500 transition-colors font-mono"><Send className="w-5 h-5" aria-hidden="true" />Message us on Telegram</a>}
          {desk && <p className="text-white/60 font-mono text-sm">Or email <a href={`mailto:${desk}`} className="underline hover:text-red-500">{desk}</a></p>}
        </div>
        <div className="lg:col-span-3 grid gap-4">
          {token && <p role="status" className="rounded-md border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-mono text-white/70">{draft ? "Welcome back. Your saved answers are in the form below." : "That link has expired or was already used up. Please fill in the form again."}</p>}
          <EnquiryForm {...formProps(s, "contact", typeof draft?.service_slug === "string" ? draft.service_slug : undefined, draft ?? undefined)} />
        </div>
      </div>
    </InnerPage>
  )
}
