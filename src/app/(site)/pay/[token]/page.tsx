import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { isLinkToken, linkTokenHash } from "@almash/kit/payments"
import { InnerPage } from "@/features/site/inner-shell"
import { CardBox } from "@/features/pay/CardBox"
import { rpc } from "@/lib/db/repo"
import { money } from "@/lib/money"
import { settlePayment } from "@/server/actions/pay"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Pay an invoice | TokenRocket", robots: { index: false, follow: false } }
interface View { number: string; label: string; project: string; project_name: string; project_id: string; currency: string; subtotal_cents: number; tax_cents: number; total_cents: number; paid_cents: number; due_cents: number; status: string }

// The card page for one invoice. The pay link is the key: it lasts two hours and shows no contact details.
export default async function PayPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ back?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams])
  if (!isLinkToken(token)) notFound()
  if (sp.back) await settlePayment(token)
  const v = await rpc<View | null>("invoice_pay_view", { p_token_sha256: await linkTokenHash(token) })
  if (!v) notFound()
  const rows: Array<[string, string]> = [["Invoice", v.number], ["For", v.label], ["Project", `${v.project} ${v.project_name}`], ["Amount", money(v.subtotal_cents, v.currency)],
    ...(v.tax_cents > 0 ? [["HST", money(v.tax_cents, v.currency)] as [string, string]] : []), ["Total", money(v.total_cents, v.currency)], ...(v.paid_cents > 0 && v.status !== "paid" ? [["Already paid", money(v.paid_cents, v.currency)] as [string, string]] : [])]
  return (
    <InnerPage title={v.status === "paid" ? "Invoice paid" : `Pay invoice ${v.number}`} kicker="Payment" crumbs={[["Home", "/"], ["Account", "/account"], ["Payment"]]}>
      <dl className="rounded-xl border border-white/10 bg-white/[0.03] p-5 divide-y divide-white/10 font-mono text-sm">{rows.map(([k, val]) => <div key={k} className="flex justify-between gap-6 py-2"><dt className="text-white/60">{k}</dt><dd className="text-white text-right">{val}</dd></div>)}</dl>
      {v.status === "paid" ? <div role="status" data-testid="paid" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 font-mono text-emerald-100 space-y-3">
          <p>Paid: {money(v.total_cents, v.currency)}. Thank you. Your receipt is on its way by email.</p>
          <Link href={`/account/projects/${v.project_id}`} className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Back to my project</Link></div>
        : v.status !== "open" ? <p role="status" className="font-mono text-white/80">This invoice is no longer due.</p>
        : <section className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-3"><h2 className="text-xl font-sans font-bold text-white">Card</h2><CardBox link={token} total={money(v.due_cents, v.currency)} returnPath={`/pay/${token}`} /></section>}
    </InnerPage>)
}
