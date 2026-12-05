import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage, JsonLd, Prose } from "@/features/site/inner-shell"
import { pageInfo } from "@/lib/pages"
import { setting, site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"

const info = pageInfo("/cancellation-policy")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/cancellation-policy" })

// What a client can expect if they cancel. The refund share is the setting the statement of work also reads, so the two never differ.
export default async function CancellationPolicy() {
  const pct = setting(await site(), "billing.cancel_refund_pct") || "80"
  return (
    <InnerPage title="Cancellation and refunds" crumbs={[["Home", "/"], ["Cancellation policy"]]}>
      <JsonLd json={pageGraph({ path: "/cancellation-policy", trail: [["Home", "/"], ["Cancellation policy"]] })} />
      <Prose>
        <h2>Before work starts</h2>
        <p>You may cancel by writing to us. If work has not started, we refund {pct} percent of the deposit.</p>
        <h2>After work starts</h2>
        <p>The deposit is kept, and you pay for the milestones we already delivered.</p>
        <h2>How a refund is sent</h2>
        <p>Refunds are sent in crypto, to an address you give us. A refund above our review limit is approved by a second person before it is sent. You get an email with the transaction when it is sent. Open invoices of a cancelled project are voided.</p>
        <h2>If we end the agreement</h2>
        <p>We may end a statement of work if an invoice is unpaid 30 days after its due date, or if continuing would break the law.</p>
        <p>The exact words are in the statement of work you sign. Questions? Write on your project page, or <Link href="/contact">send us a message</Link>.</p>
      </Prose>
    </InnerPage>)
}
