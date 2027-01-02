import type { Metadata } from "next"
import Link from "next/link"
import { faq } from "@almash/kit/seo"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { CtaBand } from "@/features/site/ui"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph, SITE } from "@/lib/site-seo"

const info = pageInfo("/how-we-work")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/how-we-work" })

const STEPS: Array<[string, string]> = [
  ["Tell us about your project", "Send the enquiry form with your stage, budget range and timeline. A person from our team reads it and replies."],
  ["Get your proposal", "We send one proposal for your enquiry: what we will do, in what order, the milestones and the price, line by line. It stays open for a set number of days."],
  ["Accept and sign online", "Open the proposal from its email. Read the statement of work, type your name to sign it and accept. No paper, no printing."],
  ["Pay the deposit", "From the same page, pay the deposit in crypto: pick the coin and network, and send the exact amount to the address shown. Work starts once the transfer is confirmed on the network."],
  ["Follow the work", "Your client account shows each milestone and its date, deliverables to approve, messages with the team and your signed documents."],
  ["Change what you need", "Ask for a change in your account. We price it there, and it starts only when you accept it."],
  ["Delivery and the balance", "When every milestone is done, the balance is invoiced. Pay it in crypto from your account; the receipt with its transaction and the invoice PDF stay there."]
]
const FAQ: Array<[string, string]> = [
  ["Do you promise results?", "We commit to the work in the statement of work and report what it achieved. Nobody honest can promise a token price, a listing or a return, and no part of our price depends on one."],
  ["What if I cancel?", "Before work starts, we refund the part of the deposit your statement of work shows, in crypto to an address you give us. After work starts, you pay for the milestones already delivered."],
  ["Who sees my documents?", "You and our team. Your signed statement of work is kept as a certified copy in your account, with the record of your signature."]
]

// How a project runs, from the first enquiry to delivery: the public explainer of R2's client flow.
export default async function HowWeWork() {
  const s = await site()
  const howto = { "@type": "HowTo", "@id": `${SITE.origin}/how-we-work#steps`, name: "How a TokenRocket project works", step: STEPS.map(([name, text], i) => ({ "@type": "HowToStep", position: i + 1, name, text })) }
  return (
    <InnerPage title="How a project works" kicker="How we work" crumbs={[["Home", "/"], ["How we work"]]}>
      <JsonLd json={pageGraph({ path: "/how-we-work", trail: [["Home", "/"], ["How we work"]], nodes: [howto, faq(FAQ.map(([question, answer]) => ({ question, answer })))] })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed">Every TokenRocket project follows the same plain path: one proposal, a statement of work you sign online, a deposit, then milestones you can follow and approve in your own client account.</p>
      <ol className="space-y-4">{STEPS.map(([t, d], i) => (
        <li key={t} className="rounded-xl border border-white/10 bg-white/[0.03] p-5"><h2 className="text-xl font-sans font-bold text-white"><span className="text-red-500">{i + 1}.</span> {t}</h2><p className="mt-2 text-white/70 font-mono leading-relaxed">{d}</p></li>))}</ol>
      <h2 className="text-2xl font-sans font-bold text-white pt-4">Questions about the process</h2>
      <dl className="space-y-4">{FAQ.map(([q, a]) => <div key={q}><dt className="font-sans font-bold text-white">{q}</dt><dd className="text-white/70 font-mono leading-relaxed">{a}</dd></div>)}</dl>
      <p className="text-white/70 font-mono">Read the <Link href="/guide" className="underline text-red-500">client guide</Link> or the <Link href="/faq" className="underline text-red-500">FAQ</Link>. Already a client? <Link href="/account/sign-in" className="underline text-red-500">Sign in to your account</Link>.</p>
      <ServiceBar services={s.services} />
      <CtaBand />
    </InnerPage>)
}
