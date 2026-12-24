import { Send } from "lucide-react"
import { EnquiryForm, type EnquiryFormProps } from "../enquiry-form"
import { HomeSection } from "./head"

export function ContactSection({ form, telegram }: { form: EnquiryFormProps; telegram: string | null }) {
  return (
    <HomeSection id="contact" kicker="Contact" title="Ready to" accent="Launch Properly?">
      <p className="text-white/75 font-mono leading-relaxed">Let{"'"}s talk about your project. Fill out the form and we{"'"}ll get back to you {form.replyPromise}.</p>
      <EnquiryForm {...form} />
      {telegram && <a href={telegram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3 min-h-11 text-white/75 hover:text-red-400 font-mono"><Send className="w-5 h-5" aria-hidden="true" />Message us on Telegram</a>}
    </HomeSection>
  )
}
