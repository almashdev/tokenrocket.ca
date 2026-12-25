import Link from "next/link"
import { BTN_QUIET, Badge, Card, Do, Empty, Notice, Table, Tile, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { NOTES } from "@/features/notes/config"
import { writerState } from "@/features/notes/writer"
import { door } from "@/server/staff-session"

export const metadata = { title: "Notes" }

interface Row { slug: string; title: string; description: string; status: "published" | "draft"; source: "seed" | "pipeline"; topic: string; published_at: string | null; updated_at: string }
// Admin > Notes: every note of the quiet blog, who wrote it, and a button to take one off the site or put it back.
export default async function NotesAdmin({ searchParams }: { searchParams: Q }) {
  const { rows } = await door<{ rows: Row[] }>("admin_read", "notes")
  const live = rows.filter((r) => r.status === "published").length, used = new Set(rows.map((r) => r.topic))
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Notes</h1>
    <Notice q={await searchParams} />
    <p className="text-sm font-mono text-white/70 max-w-3xl">{writerState(process.env)}</p>
    <div className="grid grid-cols-2 max-[22.5rem]:grid-cols-1 lg:grid-cols-3 gap-3">
      <Tile label="Live" value={live} /><Tile label="Taken down" value={rows.length - live} /><Tile label="Topics not written yet" value={NOTES.topics.filter((t) => !used.has(t.id)).length} />
    </div>
    <Card title={`Notes (${rows.length})`}>
      {rows.length ? <Table head={["Note", "Status", "Written", "Published", ""]} rows={rows.map((r) => { const on = r.status === "published"; return [
        on ? <Link key="t" href={`/notes/${r.slug}`} className="underline underline-offset-4">{r.title}</Link> : r.title,
        <Badge key="b" tone={on ? "ok" : undefined}>{on ? "live" : "taken down"}</Badge>, r.source === "seed" ? "By hand" : "By the model", r.published_at ? when(r.published_at) : "never",
        <Do key="d" admin name="note_set" back="/admin/notes" params={{ slug: r.slug, live: on ? "off" : "on" }}><button data-bm="ghost" className={BTN_QUIET} aria-label={`${on ? "Take down" : "Publish"}: ${r.title}`}>{on ? "Take down" : "Publish"}</button></Do>] })} />
        : <Empty>No notes yet. The hourly job adds the first ones.</Empty>}
    </Card>
  </>)
}
