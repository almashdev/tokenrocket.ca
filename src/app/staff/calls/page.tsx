import { Card, Empty } from "@/features/portal/ui"
import { site, setting } from "@/lib/site"
import { door } from "@/server/staff-session"

interface Script { kind: "situation" | "faq"; code: string; title: string; body: { steps?: string[]; a?: string } }
// The TokenRocket tab of the call helper. Calls are answered on the shared line in the hub: greet with your own name,
// never a business name. Tokens such as {{contact.reply_promise}} are filled from settings, never typed.
export default async function Calls() {
  const [r, s] = await Promise.all([door<{ rows: Script[] }>("staff_read", "call_scripts"), site()])
  const fill = (t: string) => t.replace(/\{\{([a-z_.]+)\}\}/g, (_m, k: string) => setting(s, k) || "")
  const number = setting(s, "phone.shared_number")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Calls</h1>
    <Card title="The shared line"><p className="text-sm font-mono text-white/70">Calls and texts run through the Almash hub on one shared number{number ? ` (${number})` : ""}. Greet with your own name only. Sales takes new enquiries, proposals and pricing. Delivery takes live projects. Texts are signed with your name.</p></Card>
    <Card title="Situations">{r.rows.some((x) => x.kind === "situation") ? <div className="grid md:grid-cols-2 gap-4">{r.rows.filter((x) => x.kind === "situation").map((x) => (
      <div key={x.code} className="rounded-lg border border-white/10 p-4"><h3 className="font-sans font-bold text-white">{x.title}</h3><ol className="list-decimal pl-5 mt-2 space-y-1 text-sm font-mono text-white/75">{(x.body.steps ?? []).map((st) => <li key={st}>{fill(st)}</li>)}</ol></div>))}</div> : <Empty>No scripts yet.</Empty>}</Card>
    <Card title="Quick answers"><dl className="space-y-3">{r.rows.filter((x) => x.kind === "faq").map((x) => <div key={x.code}><dt className="font-sans font-semibold text-white">{x.title}</dt><dd className="text-sm font-mono text-white/75">{fill(x.body.a ?? "")}</dd></div>)}</dl></Card>
  </>)
}
