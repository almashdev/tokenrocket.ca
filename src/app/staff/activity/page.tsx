import Link from "next/link"
import { Card, Empty, Table, when } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

export default async function Activity() {
  const r = await door<{ rows: Array<{ id: number; at: string; kind: string; summary: string; url: string | null; actor: string | null }> }>("staff_read", "activity", { limit: 100 })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Activity</h1>
    <Card>{r.rows.length ? <Table head={["When", "What", "Who"]} rows={r.rows.map((a) => [when(a.at), a.url ? <Link key="u" href={a.url} className="underline">{a.summary}</Link> : a.summary, a.actor])} /> : <Empty>Nothing has happened yet.</Empty>}</Card>
  </>)
}
