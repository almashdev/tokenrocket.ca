import { sourceName } from "@/lib/source-words";
import { BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

export const metadata = { title: "Lead origins" }

interface Origins { rows: Array<{ source: string; path: string; leads: number; won: number }> }
interface Dupes { rows: Array<{ key: string; ids: string[]; names: string[] }> }

// Where leads came from in the last 90 days (the source and the page they sent the form from), and leads that share an
// email address, which can be merged into one: enquiries, notes and the client account follow the lead that is kept.
export default async function LeadOrigins({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const [q, o, d] = await Promise.all([searchParams, door<Origins>("staff_read", "lead_origins", {}), door<Dupes>("staff_read", "lead_dupes", {})])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Lead origins</h1>
    <Notice q={q} />
    <Card title="Where leads came from (90 days)">{o.rows.length ? <Table head={["Source", "Page", "Leads", "Won"]} rows={o.rows.map((r) => [sourceName(r.source), r.path || "No page known", String(r.leads), String(r.won)])} /> : <Empty>No leads yet.</Empty>}</Card>
    <Card title="Possible duplicates">{d.rows.length ? d.rows.map((g) => (
      <Do key={g.key} name="lead_merge" back="/staff/leads/origins" className="flex flex-wrap items-end gap-2 py-2">
        <span className="font-mono text-sm text-white/80 w-full">{g.key}</span>
        <select name="p.from" aria-label="Merge this one" className={`${INPUT} w-52`}>{g.ids.map((id, i) => <option key={id} value={id} className="bg-gray-900">{g.names[i] || "No name"} ({id.slice(0, 8)})</option>)}</select>
        <span className="font-mono text-sm text-white/60">into</span>
        <select name="p.into" aria-label="Keep this one" defaultValue={g.ids[0]} className={`${INPUT} w-52`}>{g.ids.map((id, i) => <option key={id} value={id} className="bg-gray-900">{g.names[i] || "No name"} ({id.slice(0, 8)})</option>)}</select>
        <button data-bm="ghost" className={BTN_QUIET}>Merge</button>
      </Do>)) : <Empty>No two leads share an email address.</Empty>}</Card>
  </>)
}
