import type { Faq } from "@/lib/site-types"

/** The questions every client asks before the first call; the service pages add their own. */
export const GENERAL_FAQ: Faq[] = [
  { q: "What stage does a project need to be at?", a: "Any stage. We work with teams before a token exists, in the weeks before a launch and long after it. The proposal starts from where you are now." },
  { q: "How do you price a project?", a: "From your scope, your timeline and your budget range. You tell us the range in the enquiry and the proposal shows what fits inside it, line by line." },
  { q: "How fast do you reply?", a: "Every enquiry gets a reply from a person. Send the form, or message us on Telegram, and we answer with a first plan or the questions we need answered." },
  { q: "Do you guarantee results or token prices?", a: "No. Nobody honest can promise a price. We commit to the work in the proposal and report what it achieved: reach, members, conversions and retention." },
  { q: "Is anything on this site financial advice?", a: "No. Nothing on TokenRocket is financial, investment or legal advice. Your team stays responsible for the token, its legal status and the claims made about it." },
  { q: "How do I accept a proposal?", a: "Open the link in your proposal email. You read the plan and the statement of work, type your name to sign, then pay the deposit in crypto from the same page. It takes a few minutes and no paper." },
  { q: "How do payments work?", a: "A deposit when you sign, set out in your proposal, and the rest invoiced on delivery. You pay in crypto, straight to our own wallet: pick the coin and network, and send the exact amount shown to the address shown. Your invoice is in US or Canadian dollars; Canadian clients pay HST, clients outside Canada pay no Canadian tax." },
  { q: "Which coins can I pay with?", a: "Stablecoins (USDT and USDC) on the networks shown on the payment page, plus ETH and BTC. A stablecoin is counted one to one with the US dollar. For ETH and BTC we hold the amount at the market rate for a short time, shown on the page." },
  { q: "What if I send the wrong amount or use the wrong network?", a: "Send exactly the amount shown: its last digits tell us the payment is yours. If less arrives, we credit it and you pay the rest; if more arrives, we send the extra back or keep it toward your next invoice, as you prefer. A coin sent on a network the page did not show may be lost, so check the network before you send." },
  { q: "Can the scope change after I sign?", a: "Yes. Ask for the change in your client account. We price it there, and nothing changes until you accept it." },
  { q: "Where do I follow my project?", a: "In your client account: milestones and their dates, deliverables to approve, invoices, your signed documents and messages with the team. Sign in with your email address and a one-time link." },
  { q: "Can I save my enquiry and finish it later?", a: "Yes. Choose Save and finish later and we email you a link that opens the form with your answers in place." }
]
