import type { Metadata } from "next"
import { Send } from "lucide-react"
import { EnquiryForm } from "@/features/site/enquiry-form"
import { formProps } from "@/features/site/form-props"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { pageInfo } from "@/lib/pages"
import { setting, site, telegramUrl } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

const info = pageInfo("/contact")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/contact" })

export default async function Contact() {
  const s = await site()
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
        <EnquiryForm {...formProps(s, "contact")} />
      </div>
    </InnerPage>
  )
}
