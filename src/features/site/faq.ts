import type { Faq } from "@/lib/site-types"

/** The questions every client asks before the first call; the service pages add their own. */
export const GENERAL_FAQ: Faq[] = [
  { q: "What stage does a project need to be at?", a: "Any stage. We work with teams before a token exists, in the weeks before a launch and long after it. The proposal starts from where you are now." },
  { q: "How do you price a project?", a: "From your scope, your timeline and your budget range. You tell us the range in the enquiry and the proposal shows what fits inside it, line by line." },
  { q: "How fast do you reply?", a: "Every enquiry gets a reply from a person. Send the form, or message us on Telegram, and we answer with a first plan or the questions we need answered." },
  { q: "Do you guarantee results or token prices?", a: "No. Nobody honest can promise a price. We commit to the work in the proposal and report what it achieved: reach, members, conversions and retention." },
  { q: "Is anything on this site financial advice?", a: "No. Nothing on TokenRocket is financial, investment or legal advice. Your team stays responsible for the token, its legal status and the claims made about it." },
  { q: "Can I save my enquiry and finish it later?", a: "Yes. Choose Save and finish later and we email you a link that opens the form with your answers in place." }
]
