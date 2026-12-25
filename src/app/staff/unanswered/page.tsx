import Link from "next/link"
import { Badge, Card, Empty, Notice, Table, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { waitWords } from "@/features/portal/wait"
import { door } from "@/server/staff-session"

export const metadata = { title: "Unanswered" }

interface Row { kind: string; id: string; title: string; who: string | null; excerpt?: string; waiting_since: string; waiting_min: number; owner: string | null; late: boolean; url: string }
// Who is waiting for us: leads with no first reply and client messages with no answer, the longest wait first (owner rule: nobody waits unseen).
export default async function Unanswered({ searchParams }: { searchParams: Q }) {
  const r = await door<{ leads: Row[]; messages: Row[]; target_min: number; message_target_min: number }>("staff_read", "unanswered")
  const all = [...r.leads, ...r.messages].sort((a, b) => Date.parse(a.waiting_since) - Date.parse(b.waiting_since))
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Unanswered</h1>
    <Notice q={await searchParams} />
    <Card>
      <p className="text-sm font-mono text-white/70">A lead should get a first reply within {waitWords(r.target_min)}. A client message should get an answer within {waitWords(r.message_target_min)}. Late ones are marked.</p>
      {all.length ? <Table head={["Waiting", "What", "Who", "Owner", "Since"]} rows={all.map((x) => [
        <span key="w">{x.late ? <Badge tone="hot">{waitWords(x.waiting_min)}</Badge> : <Badge>{waitWords(x.waiting_min)}</Badge>}</span>,
        <span key="t"><Badge tone="muted">{x.kind === "lead" ? "Lead" : "Message"}</Badge> <Link href={x.url} className="underline text-white">{x.title}</Link>{x.excerpt && <span className="block text-white/50">{x.excerpt}</span>}</span>,
        x.who ?? "", x.owner ?? "Open pool", when(x.waiting_since)])} /> : <Empty>Nobody is waiting for an answer.</Empty>}
    </Card>
  </>)
}
