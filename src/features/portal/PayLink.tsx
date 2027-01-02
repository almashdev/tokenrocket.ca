"use client"

import { useActionState } from "react"
import { payLink, type PayLinkState } from "@/server/actions/projects"
import { CopyText } from "./copy"
import { BTN_QUIET } from "./look"

/** A fresh link to the payment page of one open invoice, to send to the client by hand. It shows once. */
export function PayLink({ invoice, number }: { invoice: string; number: string }) {
  const [s, run, pending] = useActionState(payLink, { ok: true, message: "" } as PayLinkState)
  return (
    <form action={run} className="space-y-1">
      <input type="hidden" name="invoice_id" value={invoice} />
      <button data-bm="ghost" disabled={pending} title={pending ? "One moment: this is still working." : undefined} className={BTN_QUIET}>{pending ? "Making the link" : "Get the pay link"}</button>
      {s.link && <p className="text-sm font-mono text-white"><CopyText value={s.link} label={`pay link of ${number}`} /></p>}
      {s.message && <p role={s.ok ? "status" : "alert"} className={`text-xs font-mono ${s.ok ? "text-white/70" : "text-red-300"}`}>{s.message}</p>}
    </form>)
}
