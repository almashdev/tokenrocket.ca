import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { Q } from "@/features/portal/types"
import { CODE_STATE, codeLimits, prizeLine, useLine, type Codes } from "@/features/discounts/words"
import { torontoToday } from "@/lib/dates"
import { door, requireStaff } from "@/server/staff-session"

export const metadata = { title: "Discount codes" }
const label = "text-sm font-mono text-white/70 min-w-0", BACK = "/staff/discount-codes"

// The codes that take money off a proposal. An Admin makes and stops them; Sales see which are open and where each was used.
export default async function DiscountCodes({ searchParams }: { searchParams: Q }) {
  const [r, q, me] = await Promise.all([door<Codes>("staff_read", "discount_codes"), searchParams, requireStaff()])
  const admin = me.role === "admin"
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Discount codes</h1>
    <Notice q={q} />
    {admin && <Card title="Make a code"><Do admin name="discount_code_make" back={BACK} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className={label}>Code<input name="p.code" required maxLength={24} autoComplete="off" placeholder="LAUNCH10" className={INPUT} /></label>
        <label className={label}>Percent off<input name="p.percent" inputMode="decimal" className={INPUT} /></label>
        <label className={label}>Or USD off<input name="p.usd" inputMode="decimal" className={INPUT} /></label>
        <label className={label}>Or CAD off<input name="p.cad" inputMode="decimal" className={INPUT} /></label>
        <label className={label}>Last day<input type="date" name="p.last_day" min={torontoToday()} className={INPUT} /></label>
        <label className={label}>Times in all<input name="p.max_uses" inputMode="numeric" className={INPUT} /></label>
        <label className={label}>Times for each client<input name="p.max_per_client" inputMode="numeric" defaultValue="1" className={INPUT} /></label>
        <label className={label}>Lowest price in USD<input name="p.min_usd" inputMode="decimal" className={INPUT} /></label>
        <label className={label}>Lowest price in CAD<input name="p.min_cad" inputMode="decimal" className={INPUT} /></label>
        <label className={`${label} sm:col-span-2 lg:col-span-3`}>What it is for (only staff read it)<input name="p.note" maxLength={200} className={INPUT} /></label>
      </div>
      <p className="text-xs font-mono text-white/65">Write a percent, or an amount. An amount works in the currency you write it in. Leave a limit empty for none. A code never changes later: stop it and make a new one.</p>
      <button data-bm="primary" className={BTN}>Make the code</button></Do></Card>}
    <Card title="Every code">
      {r.rows.length ? <ul className="divide-y divide-white/10">{r.rows.map((c) => <li key={c.id} id={c.code} className="py-3 space-y-1 text-sm font-mono text-white/80 scroll-mt-20">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><strong className="text-white"><CopyText value={c.code} label="code" /></strong><Badge tone={c.state === "open" ? "ok" : "muted"}>{CODE_STATE[c.state] ?? c.state}</Badge>{c.source === "prize" && <Badge>prize</Badge>}<span className="text-white">{c.words}</span>
          {admin && ["open", "stopped"].includes(c.state) && <Do admin name="discount_code_stop" back={BACK} params={{ id: c.id, stop: String(c.state === "open") }} className="ml-auto"><button data-bm="ghost" aria-label={`${c.state === "open" ? "Stop" : "Use again"} ${c.code}`} className={BTN_QUIET}>{c.state === "open" ? "Stop" : "Use again"}</button></Do>}</div>
        <p>{codeLimits(c)}{c.by ? `. Made by ${c.by}` : ""}</p>{c.note && <p className="text-white/65">{c.note}</p>}
        {c.lead_id && <Link href={`/staff/leads/${c.lead_id}`} className="inline-flex items-center min-h-11 sm:min-h-8 underline">Who won it</Link>}
        {c.uses.map((u) => <p key={u.enquiry_id + u.at} className={u.released_at ? "text-white/60" : ""}><Link href={`/staff/proposals/${u.enquiry_id}`} className="underline">{u.number}</Link>, {when(u.at)}: {useLine(u)}</p>)}</li>)}</ul>
        : <Empty>No code exists yet. {admin ? "Make the first one above." : "An Admin makes them."}</Empty>}
      <p className="text-xs font-mono text-white/65 border-t border-white/10 pt-3">{prizeLine(r)}</p>
    </Card>
  </>)
}
