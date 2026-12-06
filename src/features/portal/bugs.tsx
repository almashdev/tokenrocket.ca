import Link from "next/link"
import { Badge, BTN_QUIET, Card, Do, Empty, INPUT, Table, when } from "@/features/portal/ui"

export interface Bug { id: string; number: string; status: "new" | "triaged" | "fixed" | "wont_fix"; severity: "blocks_work" | "annoying" | "cosmetic"; portal: string; page_path: string; happened: string; created_at: string; fixed_in: string | null; screenshot_count: number; reporter: { id: string; name: string } | null
  expected?: string | null; steps?: string | null; context?: Record<string, unknown>; client_logs?: Array<{ kind: string; msg: string }>; screenshots?: Array<{ path: string }>; admin_notes?: string | null }
export const STATUS_LABEL = { new: "New", triaged: "Triaged", fixed: "Fixed", wont_fix: "Won't fix" } as const
export const SEV_LABEL = { blocks_work: "Blocks work", annoying: "Annoying", cosmetic: "Cosmetic" } as const
const tone = (s: Bug["severity"]) => (s === "blocks_work" ? "hot" : s === "annoying" ? "warm" : "muted") as "hot" | "warm" | "muted"

/** The list both portals use: an Admin sees every report, anyone else their own. `base` is the page the detail opens on. */
export function BugTable({ rows, base }: { rows: Bug[]; base: string }) {
  return rows.length ? <Table head={["Report", "How bad", "Status", "Page", "Who", "Sent"]} rows={rows.map((b) => [
    <Link key="n" href={`${base}/${b.id}`} className="underline text-white">{b.number}<span className="block text-white/50 max-w-md truncate">{b.happened}</span></Link>,
    <Badge key="s" tone={tone(b.severity)}>{SEV_LABEL[b.severity]}</Badge>, <Badge key="t" tone={b.status === "fixed" ? "ok" : "muted"}>{STATUS_LABEL[b.status]}</Badge>,
    b.page_path, b.reporter?.name ?? "", when(b.created_at)])} /> : <Empty>No reports here.</Empty>
}

export function BugDetail({ b, admin, back, shotBase }: { b: Bug; admin: boolean; back: string; shotBase: string }) {
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">{b.number}: {SEV_LABEL[b.severity].toLowerCase()}</h1>
    <Card>
      <p className="flex flex-wrap gap-2"><Badge tone={tone(b.severity)}>{SEV_LABEL[b.severity]}</Badge><Badge tone={b.status === "fixed" ? "ok" : "muted"}>{STATUS_LABEL[b.status]}</Badge><Badge>{b.portal}</Badge>{b.fixed_in && <Badge tone="ok">fixed in {b.fixed_in}</Badge>}</p>
      <p className="text-sm font-mono text-white/60">Sent {when(b.created_at)} by {b.reporter?.name ?? "someone who has left"} on {b.page_path}</p>
      <h2 className="text-sm font-sans font-bold text-white">What happened</h2><p className="text-sm font-mono text-white/80 whitespace-pre-wrap">{b.happened}</p>
      {b.expected && <><h2 className="text-sm font-sans font-bold text-white">What was expected</h2><p className="text-sm font-mono text-white/80 whitespace-pre-wrap">{b.expected}</p></>}
      {b.steps && <><h2 className="text-sm font-sans font-bold text-white">Steps</h2><p className="text-sm font-mono text-white/80 whitespace-pre-wrap">{b.steps}</p></>}
      {!!b.screenshots?.length && <div className="flex flex-wrap gap-3">{b.screenshots.map((_, i) => <a key={i} href={`${shotBase}?id=${b.id}&n=${i}`} target="_blank" rel="noopener noreferrer" className="block"><img src={`${shotBase}?id=${b.id}&n=${i}`} alt={`Picture ${i + 1} of ${b.number}`} loading="lazy" className="max-h-48 rounded-md border border-white/15" /></a>)}</div>}
      {b.admin_notes && <><h2 className="text-sm font-sans font-bold text-white">Notes from the Admin</h2><p className="text-sm font-mono text-white/80 whitespace-pre-wrap">{b.admin_notes}</p></>}
    </Card>
    {admin && <Card title="Triage">
      <Do admin name="bug_report_update" back={`${back}/${b.id}`} params={{ id: b.id }} className="grid md:grid-cols-[1fr_1fr_2fr_auto] gap-3 items-end">
        <label className="text-xs font-mono text-white/50">Status<select name="p.status" defaultValue={b.status} className={INPUT}>{(Object.keys(STATUS_LABEL) as Array<keyof typeof STATUS_LABEL>).map((k) => <option key={k} value={k} className="bg-gray-900">{STATUS_LABEL[k]}</option>)}</select></label>
        <label className="text-xs font-mono text-white/50">Fixed in (release)<input name="p.fixed_in" defaultValue={b.fixed_in ?? ""} maxLength={40} className={INPUT} /></label>
        <label className="text-xs font-mono text-white/50">Note<textarea name="p.note" rows={2} defaultValue={b.admin_notes ?? ""} maxLength={8000} className="min-h-10 px-3 py-2 rounded-md bg-white/5 border border-white/15 text-white text-sm font-mono w-full" /></label>
        <button data-bm="ghost" className={BTN_QUIET}>Save</button>
      </Do>
    </Card>}
    {!!b.client_logs?.length && admin && <Card title={`The browser's last ${b.client_logs.length} errors`}><Table head={["Kind", "Message"]} rows={b.client_logs.map((l) => [l.kind, l.msg])} /></Card>}
    {admin && b.context && <Card title="The browser and the build"><pre className="text-xs font-mono text-white/70 overflow-x-auto whitespace-pre-wrap">{JSON.stringify(b.context, null, 2)}</pre></Card>}
  </>)
}
