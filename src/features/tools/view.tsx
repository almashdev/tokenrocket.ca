import "./tools.css"
import type { ReactNode } from "react"
import { faq } from "@almash/kit/seo"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { ServiceBar } from "@/features/site/service-bar"
import { site } from "@/lib/site"
import { CtaBand, CtaLink } from "@/features/site/ui"
import { pageInfo } from "@/lib/pages"
import { meta, pageGraph, SITE } from "@/lib/site-seo"
import { COPY } from "./copy"
import { ToolCards } from "./cards"
import { PrintButton } from "@/features/account/PrintButton"
import { CopyButton } from "./buttons"
import { sendPath, TOOLS, toolPath, type Plan, type Tool } from "./plan"

const info = (tool: Tool) => pageInfo(toolPath(tool))
export const toolMeta = (tool: Tool) => meta({ title: info(tool).title, description: info(tool).description, path: toolPath(tool) })

/** Every tool page: the lead, the result once there is one, the form, the method, the questions and the other tools. */
export async function ToolPage({ tool, result, form }: { tool: Tool; result?: ReactNode; form: ReactNode }) {
  const c = COPY[tool], name = TOOLS.find((t) => t.slug === tool)!.name, path = toolPath(tool)
  const s = await site()
  const app = { "@type": "WebApplication", "@id": `${SITE.origin}${path}#app`, name, url: `${SITE.origin}${path}`, description: info(tool).description, applicationCategory: "BusinessApplication", operatingSystem: "Any", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, provider: { "@id": `${SITE.origin}/#organization` } }
  return (
    <InnerPage title={c.title} kicker="Free tool" crumbs={[["Home", "/"], ["Free tools", "/tools"], [name]]}>
      <JsonLd json={pageGraph({ path, trail: [["Home", "/"], ["Free tools", "/tools"], [name]], nodes: [app, faq(c.faq.map((f) => ({ question: f.q, answer: f.a })))] })} />
      <p className="text-lg text-white/80 font-mono leading-relaxed no-print">{c.lead}</p>
      {result}
      {form}
      <section aria-labelledby="method" className="space-y-3 no-print">
        <h2 id="method" className="text-2xl font-sans font-bold text-white">How it works</h2>
        {c.method.map((x) => <p key={x} className="text-white/70 font-mono leading-relaxed">{x}</p>)}
      </section>
      <section aria-labelledby="questions" className="space-y-4 no-print">
        <h2 id="questions" className="text-2xl font-sans font-bold text-white">Questions about this tool</h2>
        <dl className="space-y-4">{c.faq.map((f) => <div key={f.q} className="p-4 rounded-xl bg-white/[0.03] border border-white/10"><dt className="font-sans font-semibold text-white">{f.q}</dt><dd className="text-sm text-white/70 font-mono mt-2 leading-relaxed">{f.a}</dd></div>)}</dl>
      </section>
      <section aria-labelledby="others" className="space-y-4 no-print">
        <h2 id="others" className="text-2xl font-sans font-bold text-white">Other free tools</h2>
        <ToolCards skip={tool} level="h3" />
      </section>
      <ServiceBar services={s.services} />
      <div className="no-print"><CtaBand /></div>
    </InnerPage>
  )
}
/** The result's frame: a heading a screen reader lands on, the content, then what to do with it. */
export function Result({ plan, title, children, extra }: { plan: Plan; title: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section id="result" aria-labelledby="result-title" data-testid="tool-result" className="tl-result">
      <h2 id="result-title" className="text-2xl font-sans font-bold text-white">{title}</h2>
      {children}
      <div className="tl-actions no-print">{extra}<CopyButton text={[plan.title, "", ...plan.lines].join("\n")} label="Copy as text" /><CopyButton text="address" label="Copy the link" /><PrintButton className="tl-btn" /></div>
      <div className="tl-send no-print">
        <p className="text-sm text-white/80 font-mono leading-relaxed">Want a second pair of eyes? Send it with an enquiry and we reply with what we would do first.</p>
        <CtaLink href={sendPath(plan)}>Send this plan to TokenRocket</CtaLink>
      </div>
      <p className="print-only">Made with the free tools at {SITE.origin.replace(/^https?:\/\//, "")}/tools</p>
    </section>
  )
}
export const Problems = ({ items }: { items: string[] }) => <div id="result" role="alert" className="tl-problems"><p className="font-sans font-bold text-white">Nothing to show yet</p><ul className="list-disc pl-5">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>
