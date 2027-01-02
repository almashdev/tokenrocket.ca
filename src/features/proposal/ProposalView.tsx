import type { ReactNode } from "react"
import Link from "next/link"
import { CONSENT_TEXT, prepareContent } from "@almash/kit/esign"
import { InnerPage } from "@/features/site/inner-shell"
import { AcceptSign } from "./AcceptSign"
import { AskAgain } from "./AskAgain"
import { CodeForm } from "./CodeForm"
import { depositLeft, shutWords } from "./words"
import { seenLine, type Seen } from "@/features/pay/owed"
import { PayButton } from "@/features/pay/PayButton"
import { rpc } from "@/lib/db/repo"
import { longDate, money } from "@/lib/money"
import { signByLine } from "@/lib/start-by"

interface Line { name: string; detail: string | null; qty: number; unit_cents: number; amount_cents: number }
export interface ProposalViewData {
  number: string; project_name: string; status: string; live: boolean; version: number; currency: string; summary: string | null; weeks: number | null; deposit_pct: number; discount_cents: number; discount_code: string | null; subtotal_cents: number; tax_cents: number; total_cents: number
  expires_at: string | null; start_by?: string | null; launch_on?: string | null; lines: Line[]; milestones: Array<{ title: string; week: number }>; client: { name: string }; sow: Record<string, string> | null
  project: { id: string; status: string; signed: boolean; signed_outside: { on: string } | null; deposit: { id: string; number: string; status: string; total_cents: number; paid_cents: number; seen: Seen | null; currency: string } | null; document_id: string | null } | null
  newer: string | null; asked: boolean
}
const box = "rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-4"
const h2 = "text-xl font-sans font-bold text-white"

// The client's proposal: read it, accept and sign the statement of work, pay the deposit, all on this one page. Staff see the same page as a
// preview: without the key of the link, and with every button off, so nobody accepts from there.
export async function ProposalView({ v, token, preview }: { v: ProposalViewData; token: string; preview?: { status: string; back: string } }) {
  const agreement = v.sow ? await rpc<{ title: string; version: number; body: string } | null>("agreement_current", { p_kind: "sow" }) : null
  const sow = agreement && v.sow ? await prepareContent(agreement, v.sow).catch(() => null) : null
  const accepted = v.status === "accepted", signed = !!v.project?.signed, dep = v.project?.deposit ?? null
  const step = v.project?.status === "cancelled" || (!accepted && !v.live) ? "closed" : !signed ? "sign" : dep && dep.status === "open" ? "pay" : "done"
  const shut = step === "closed" ? shutWords(v) : null
  const signBy = step === "sign" ? signByLine(v) : null
  const off = (form: ReactNode) => preview ? <fieldset disabled>{form}</fieldset> : form
  return (
    <InnerPage title={`Proposal for ${v.project_name}`} kicker={`Reference ${v.number}`} crumbs={[["Home", "/"], ["Proposal"]]}>
      {preview && <div role="status" data-testid="preview" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-4 space-y-2 font-mono text-sm text-white">
        <p>{preview.status === "draft" ? "Preview: the client sees this page once you send the proposal." : "Preview: the client sees this page now."} Nothing is sent or counted from here, and the buttons do not work.</p>
        <Link href={preview.back} className="inline-flex items-center min-h-11 underline text-red-500">Back to the proposal</Link></div>}
      <ol className="grid grid-cols-3 gap-2 text-xs sm:text-sm font-mono" aria-label="Steps">
        {[["1. Accept and sign", step === "sign"], ["2. Pay the deposit", step === "pay"], ["3. Work starts", step === "done"]].map(([label, on]) => (
          <li key={String(label)} className={`rounded-md border px-3 py-2 ${on ? "border-red-600 text-white bg-red-600/10" : "border-white/10 text-white/60"}`} aria-current={on ? "step" : undefined}>{label}</li>))}
      </ol>
      {shut && <section className={box} data-testid="shut"><p role="status" className="font-mono text-white/80">{shut.text}</p>
        {shut.ask && off(<AskAgain token={token} />)}
        {shut.to && <Link href={shut.to.href} className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">{shut.to.label}</Link>}</section>}

      {step !== "closed" && <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3" data-testid="glance">
        {([["Total", v.sow?.total ?? money(v.total_cents, v.currency)], ["Deposit to start", v.sow?.deposit ?? `${v.deposit_pct} percent`], ["Length", v.weeks ? `${v.weeks} weeks` : "See the milestones"], accepted ? ["Reference", v.number] : ["Open until", longDate(v.expires_at)]] as Array<[string, string]>)
          .map(([k, x]) => <div key={k} className="rounded-xl border border-white/10 bg-white/[0.03] p-4"><dt className="font-mono text-xs text-white/60">{k}</dt><dd className="font-sans font-bold text-white">{x}</dd></div>)}
      </dl>}
      {signBy && <p role="status" data-testid="sign-by" className="rounded-md border border-amber-400/40 bg-amber-400/10 p-4 font-mono text-sm text-white">{signBy}</p>}
      {step === "sign" && <p className="font-mono text-sm text-white/80">Read the plan and the statement of work, then sign at the end of this page. Nothing is charged when you sign. <a href="#sign" className="inline-flex items-center min-h-11 underline text-red-500">Go to the signature</a></p>}

      <section className={box} aria-labelledby="scope">
        <h2 id="scope" className={h2}>What we will do</h2>
        {v.summary && <p className="font-mono text-white/80 whitespace-pre-line">{v.summary}</p>}
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Proposal lines"><table className="min-w-full text-sm font-mono">
          <thead><tr className="text-white/60 text-left"><th scope="col" className="py-2 pr-4">Item</th><th scope="col" className="py-2 pr-4 whitespace-nowrap">Qty</th><th scope="col" className="py-2 text-right">Amount</th></tr></thead>
          <tbody>{v.lines.map((l, i) => <tr key={i} className="border-t border-white/10 align-top"><td className="py-2 pr-4 text-white">{l.name}{l.detail && <span className="block text-white/60">{l.detail}</span>}</td><td className="py-2 pr-4 text-white/80">{l.qty}</td><td className="py-2 text-right text-white whitespace-nowrap">{money(l.amount_cents, v.currency)}</td></tr>)}</tbody>
          <tfoot className="text-white">
            {v.discount_cents > 0 && <tr className="border-t border-white/10" data-testid="discount"><td className="py-2" colSpan={2}>Discount, code {v.discount_code}</td><td className="py-2 text-right whitespace-nowrap">-{money(v.discount_cents, v.currency)}</td></tr>}
            <tr className="border-t border-white/10"><td className="py-2" colSpan={2}>Project price</td><td className="py-2 text-right whitespace-nowrap">{money(v.subtotal_cents, v.currency)}</td></tr>
            {v.tax_cents > 0 && <tr><td className="py-1" colSpan={2}>HST</td><td className="py-1 text-right whitespace-nowrap">{money(v.tax_cents, v.currency)}</td></tr>}
            <tr className="font-bold"><td className="py-2" colSpan={2}>Total</td><td className="py-2 text-right whitespace-nowrap">{money(v.total_cents, v.currency)}</td></tr>
          </tfoot>
        </table></div>
        {step === "sign" && !accepted && (v.discount_code ? <p role="status" className="text-sm font-mono text-emerald-300">The code {v.discount_code} takes {money(v.discount_cents, v.currency)} off.</p> : off(<CodeForm token={token} />))}
        <p className="text-sm font-mono text-white/70">Deposit to start: {v.deposit_pct} percent of the project price{v.tax_cents > 0 ? ", with its HST" : ""}. The rest is invoiced on delivery.{v.expires_at && step === "sign" && !accepted ? ` Open until ${longDate(v.expires_at)}.` : ""}</p>
        {accepted && v.sow && v.sow.total !== money(v.total_cents, v.currency) && <p className="text-sm font-mono text-white">With the changes you accepted the total is {v.sow.total}. The statement of work below lists them.</p>}
        {v.milestones.length > 0 && <><h3 className="text-lg font-sans font-bold text-white">Milestones</h3>
          <ul className="list-disc pl-6 font-mono text-white/80 space-y-1">{v.milestones.map((m, i) => <li key={i}>Week {m.week}: {m.title}</li>)}</ul></>}
      </section>

      {sow && step !== "closed" && <section className={box} aria-labelledby="sow">
        <h2 id="sow" className={h2}>Statement of work</h2>
        <div className="max-h-[28rem] overflow-y-auto rounded-md border border-white/10 bg-black/30 p-4 space-y-3 font-mono text-sm text-white/80" tabIndex={0} role="document" aria-label="Statement of work text">
          {sow.blocks.map((b, i) => b.t === "title" ? <p key={i} className="text-lg font-sans font-bold text-white">{b.text}</p> : b.t === "h" ? <p key={i} className="pt-2 font-sans font-bold text-white">{b.text}</p>
            : b.t === "li" ? <p key={i} className="pl-4">&bull; {b.text}</p> : <p key={i}>{b.text}</p>)}
        </div>
        {step === "sign" && <div id="sign" className="scroll-mt-24">{off(<AcceptSign token={token} signer={v.client.name} version={v.version} contentSha256={sow.contentSha256} consentText={CONSENT_TEXT} signOnly={accepted} />)}</div>}
        {signed && <p role="status" className="text-sm font-mono text-emerald-300">Signed{v.project?.signed_outside ? ` another way on ${longDate(v.project.signed_outside.on)}. The signed copy is in your account under Documents.` : <>. {v.project?.document_id ? "Your certified copy is in your account under Documents." : "Your certified copy is being made and appears in your account in a minute."}</>}</p>}
      </section>}

      {step === "pay" && dep && <section id="pay" className={box} aria-labelledby="deposit">
        <h2 id="deposit" className={h2}>Pay the deposit: {money(depositLeft(dep), dep.currency)}</h2>
        {dep.paid_cents > 0 && <p className="text-sm font-mono text-white/80" data-testid="part-paid">{money(dep.paid_cents, dep.currency)} of {money(dep.total_cents, dep.currency)} is paid. This is the rest.</p>}
        {dep.seen ? <p role="status" className="font-mono text-emerald-200" data-testid="on-its-way">{seenLine(dep.seen)}</p> : <><p className="text-sm font-mono text-white/70">Pay in crypto, straight to our wallet. You pick the coin and network on the next page and see the exact amount and address.</p>
        {off(<PayButton invoiceId={dep.id} token={token} label={`Pay ${money(depositLeft(dep), dep.currency)} in crypto`} />)}</>}
        <p className="text-xs font-mono text-white/60">Work starts once the deposit is confirmed on the network.</p>
      </section>}

      {step === "done" && v.project && <section className={box} role="status" data-testid="booked">
        <h2 className={h2}>You are booked</h2>
        <p className="font-mono text-white/80">Thank you. {dep ? "Your deposit is paid and the" : "The"} work on {v.project_name} starts now. Follow every milestone, invoice and message in your client account.</p>
        <Link href={`/account/projects/${v.project.id}`} className="inline-flex items-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Open my project</Link>
      </section>}
      <p className="text-xs font-mono text-white/50">Nothing in this proposal is financial, investment or legal advice, and no part of it depends on a token price, listing or return.</p>
    </InnerPage>)
}
