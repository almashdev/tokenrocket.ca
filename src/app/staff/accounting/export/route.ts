import { DbError } from "@/lib/db/repo"
import { fileStaff } from "@/server/mobile-views/staff-files"
import { mobileDoor } from "@/server/mobile-views/staff-auth"
import { ledgerPdf } from "@almash/kit/ledger/pdf"
import { VIEWS, isDay, isView, ledgerCsv, ledgerTables } from "@almash/kit/ledger"

// A ledger view for the accountant, as CSV or PDF: the same read and tables as the Accounting page. The database checks
// the session, the second step and the role (Finance and Admin); nothing is cached. The web session, or the app's 5-minute
// signed link.
export const dynamic = "force-dynamic"

export async function GET(req: Request): Promise<Response> {
  const s = await fileStaff(req)
  if (!s) return new Response("Not found", { status: 404 })
  const u = new URL(req.url).searchParams
  const view = u.get("view") ?? ""
  if (!isView(view)) return new Response("Choose a view.", { status: 404 })
  const p = { view, ...(isDay(u.get("from") ?? "") ? { from: u.get("from") } : {}), ...(isDay(u.get("to") ?? "") ? { to: u.get("to") } : {}), ...(/^\d{4}$/.test(u.get("account") ?? "") ? { account: u.get("account") } : {}) }
  try {
    const d = await mobileDoor<Record<string, unknown>>(s, "staff_read", "accounting", p)
    const name = `tokenrocket-${VIEWS[view].toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${String(d.from)}-to-${String(d.to)}`
    const head = { "cache-control": "private, no-store", "x-robots-tag": "noindex" }
    const words = { party: "Client", payee: "Client" }
    if (u.get("format") === "pdf") {
      const body = await ledgerPdf(`TokenRocket: ${VIEWS[view]}`, `${view === "tb" || view === "bs" ? `As of ${String(d.to)}` : `${String(d.from)} to ${String(d.to)}`}, in ${String(d.currency)}`, ledgerTables(d, false, words))
      return new Response(Buffer.from(body), { headers: { ...head, "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}.pdf"` } })
    }
    return new Response(ledgerCsv(ledgerTables(d, true, words)), { headers: { ...head, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"` } })
  } catch (e) { return new Response(e instanceof DbError ? e.message : "The books could not be read.", { status: 403 }) }
}
