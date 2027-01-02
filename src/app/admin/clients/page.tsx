import { Badge, BTN_QUIET, Card, Do, Empty, FindIn, Notice, Table, matches, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"
import Link from "next/link"
import { ViewAs } from "@/features/account/ViewBar"
import { LeadEmailBox } from "@almash/kit/ui/lead-email-box"
import { emailClient } from "@/server/actions/staff"
import { joinUrl, SUGGEST } from "@/features/clients/join"
import { History } from "@/features/inbox/Inbox"

export const metadata = { title: "Clients" }

interface C { id: string; name: string; email: string; company: string | null; created_at: string; activated_at: string | null; last_sign_in_at: string | null; delete_asked_at: string | null; closed_at: string | null; terms_version: string | null; terms_accepted_at: string | null; terms_current: boolean; projects: number; merged_into: string | null; merged_name: string | null; joined: Array<{ email: string; confirmed: boolean }>; twin: string | null }
// Client accounts: who has one, who asked to close theirs. Closing ends access at once; invoices and signed
// statements stay as records.
export default async function Clients({ searchParams }: { searchParams: Promise<Awaited<Q> & { history?: string }> }) {
  const [r, q] = await Promise.all([door<{ rows: C[] }>("admin_read", "clients", { limit: 200 }), searchParams])
  const rows = r.rows.filter((c) => matches(q.q, c.name, c.company, c.email))
  const one = r.rows.find((c) => c.id === q.history)
  if (one) return (<>
    <p className="text-sm font-mono"><Link href="/admin/clients" className="underline text-white/60">Clients</Link></p>
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-sans font-extrabold text-white">{one.name}</h1>{!one.closed_at && <div className="flex flex-wrap gap-2"><ViewAs id={one.id} kind="client" name={one.name} className={BTN_QUIET} /><Link href={joinUrl(one.id)} className={BTN_QUIET}>Join with another account</Link></div>}</div>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/70 break-all">{one.email}</p>
    {one.merged_into && <p className="text-sm font-mono text-white/80">This account was joined to <Link href={`/admin/clients?history=${one.merged_into}`} className="underline break-all">{one.merged_name}</Link>. Everything is there.</p>}
    {one.joined.length > 0 && <p className="text-sm font-mono text-white/80 break-words">Joined to this account: {one.joined.map((x) => `${x.email} (${x.confirmed ? "signs in too" : "not confirmed yet"})`).join(", ")}.</p>}
    {one.twin && <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm font-mono text-amber-100">{SUGGEST} <Link href={joinUrl(one.id, one.twin)} className="underline">See if they can be joined</Link></p>}
    {!one.closed_at && <Card title="Email"><p className="text-sm font-mono text-white/70">It is in this client&apos;s conversation in the inbox, and you get a To do when they answer.</p><LeadEmailBox to={one.email} send={emailClient.bind(null, one.id)} /></Card>}
    <Card title="History" action={<Link href={`/staff/inbox?c=${one.id}`} className="inline-flex items-center min-h-11 text-sm font-mono underline text-white/80">Open in the inbox</Link>}><History person={one.id} /></Card>
  </>)
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Clients</h1>
    <Notice q={q} />
    <FindIn action="/admin/clients" q={q.q} label="Name, company or email" />
    <Card>{rows.length ? <Table list={{ find: false, filters: ["Account", "Terms"] }} head={["Client", "Email", "Projects", "Account", "Terms", "Last sign-in", ""]} ids={rows.map((c) => c.id)} rows={rows.map((c) => [<Link key="n" href={`/admin/clients?history=${c.id}`} className="underline text-white">{`${c.name}${c.company ? `, ${c.company}` : ""}`}</Link>, <CopyText key="e" value={c.email} label="email" />, String(c.projects),
      <span key="s">{c.merged_into ? <Badge>joined</Badge> : c.closed_at ? <Badge>closed</Badge> : c.activated_at ? <Badge tone="ok">open</Badge> : <Badge>proposal only</Badge>}{c.delete_asked_at && !c.closed_at && <> <Badge tone="hot">asked to close</Badge></>}{c.twin && <Link href={joinUrl(c.id, c.twin)} className="block underline text-amber-200">Two accounts?</Link>}</span>,
      <span key="t">{c.terms_version ? <>{c.terms_current ? <Badge tone="ok">current</Badge> : <Badge>older version</Badge>} {c.terms_version}, {when(c.terms_accepted_at)}</> : "not accepted yet"}</span>, when(c.last_sign_in_at),
      !c.closed_at ? <div key="x" className="flex flex-wrap gap-2"><ViewAs id={c.id} kind="client" name={c.name} className={BTN_QUIET} /><Do admin name="client_close" back="/admin/clients" params={{ id: c.id }}><button data-bm="ghost" className={BTN_QUIET}>Close the account</button></Do></div> : null])} /> : <Empty>{q.q ? "No client matches." : "No client accounts yet. One is made when a client accepts a proposal."}</Empty>}</Card>
  </>)
}
