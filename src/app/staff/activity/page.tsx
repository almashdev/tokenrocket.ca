import Link from "next/link"
import { Card, Empty, FindIn, Table, matches, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"
import { dateWords } from "@/lib/dates"

export const metadata = { title: "Activity" }

export default async function Activity({ searchParams }: { searchParams: Q }) {
  const { q } = await searchParams
  const r = await door<{ rows: Array<{ id: number; at: string; kind: string; summary: string; url: string | null; actor: string | null }> }>("staff_read", "activity", { limit: 100 })
  const rows = r.rows.filter((a) => matches(q, a.summary, a.actor))
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Activity</h1>
    <FindIn action="/staff/activity" q={q} label="Find in the last 100" />
    <Card>{rows.length ? <Table list={{ find: false }} head={["When", "What", "Who"]} rows={rows.map((a) => [when(a.at), a.url ? <Link key="u" href={a.url} className="underline">{dateWords(a.summary)}</Link> : dateWords(a.summary), a.actor])} /> : <Empty>{q ? "Nothing matches." : "Nothing has happened yet."}</Empty>}</Card>
  </>)
}
