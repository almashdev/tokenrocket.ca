import Link from "next/link"
import { Badge, Card, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { door } from "@/server/staff-session"

export const metadata = { title: "Messages" }

// One line per client conversation, newest first. A conversation where the client spoke last is marked "Needs a reply"; the thread opens on the project.
export default async function Messages({ searchParams }: { searchParams: Q }) {
  const r = await door<{ rows: Array<{ project_id: string; number: string; project: string; client: string; last_author: string; excerpt: string; at: string; count: number; waiting: boolean; owner: string | null }> }>("staff_read", "messages", { limit: 100 })
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Messages</h1>
    <Notice q={await searchParams} />
    <Card>
      {r.rows.length ? <Table head={["", "Project", "Client", "Last message", "Messages", "Owner", "When"]} rows={r.rows.map((m) => [
        m.waiting ? <Badge key="s" tone="hot">Needs a reply</Badge> : <Badge key="s" tone="muted">Answered</Badge>,
        <Link key="p" href={`/staff/projects/${m.project_id}`} className="block sm:min-w-36 underline text-white">{m.project}<span className="block text-white/50">{m.number}</span></Link>, m.client,
        <span key="e" className="wrap-anywhere"><span className="text-white/50">{m.last_author === "client" ? "Client: " : "Us: "}</span>{m.excerpt}</span>, m.count, m.owner ?? "", when(m.at)])} /> : <Empty>No client has written yet. Messages from the client portal land here.</Empty>}
    </Card>
  </>)
}
