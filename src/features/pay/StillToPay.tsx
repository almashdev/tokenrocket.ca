import { OwedList } from "@almash/kit/payments/OwedList"
import { longDate, money } from "@/lib/money"
import { PayButton } from "./PayButton"
import { owedRows, type Owed } from "./owed"

const LOOK = { box: "rounded-xl border border-red-600/40 bg-white/[0.03] p-5 space-y-3", head: "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1", title: "text-xl font-sans font-bold text-white", total: "font-sans font-bold text-lg text-white",
  list: "divide-y divide-white/10 font-mono text-sm", row: "py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3", text: "min-w-0 flex-1 basis-60 space-y-1", name: "text-white", note: "text-white/70", due: "text-white/70", overdue: "text-red-300 font-semibold", how: "text-emerald-200",
  pay: "inline-flex items-center justify-center min-h-11 px-6 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold" }

/** Every open amount of the client, each with its own Pay button (the kit's list in this site's look). */
export const StillToPay = ({ owed, named }: { owed: Owed[]; named?: boolean }) => (
  <OwedList rows={owedRows(owed, named)} money={money} day={longDate} look={LOOK} renderPay={(r) => <PayButton invoiceId={r.key} label={`Pay ${money(r.cents, r.currency)}`} />} />)
