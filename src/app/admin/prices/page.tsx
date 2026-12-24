import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { money } from "@/lib/money"
import { door } from "@/server/staff-session"

export const metadata = { title: "Prices" }

interface Item { id: string; service_slug: string | null; kind: string; name: string; detail: string | null; usd_cents: number | null; cad_cents: number | null; weeks: number | null; active: boolean; sort: number }
const usd = (c: number | null) => (c ? String(c / 100) : "")

// The price list proposals are written from: packages and add-ons per service, in USD and CAD. Never seeded: our
// real prices are typed here. Every change is audited; a line already on a sent proposal keeps its price.
function Form({ i, services }: { i?: Item; services: Array<{ slug: string; title: string }> }) {
  return (
    <Do admin name="price_save" back="/admin/prices" params={i ? { id: i.id } : {}} className="grid gap-2 md:grid-cols-[1.2fr_1.6fr_0.8fr_0.8fr_0.8fr_0.6fr_auto] items-end border-t border-white/5 pt-3">
      <label className="text-sm font-mono text-white/70">Service<select name="p.service" defaultValue={i?.service_slug ?? ""} className={INPUT}><option value="" className="bg-gray-900">Any service</option>{services.map((s) => <option key={s.slug} value={s.slug} className="bg-gray-900">{s.title}</option>)}</select></label>
      <label className="text-sm font-mono text-white/70">Name<input name="p.name" defaultValue={i?.name ?? ""} required className={INPUT} /></label>
      <label className="text-sm font-mono text-white/70">Kind<select name="p.kind" defaultValue={i?.kind ?? "package"} className={INPUT}><option value="package" className="bg-gray-900">Package</option><option value="addon" className="bg-gray-900">Add-on</option></select></label>
      <label className="text-sm font-mono text-white/70">USD<input name="p.usd" inputMode="decimal" defaultValue={usd(i?.usd_cents ?? null)} className={INPUT} /></label>
      <label className="text-sm font-mono text-white/70">CAD<input name="p.cad" inputMode="decimal" defaultValue={usd(i?.cad_cents ?? null)} className={INPUT} /></label>
      <label className="text-sm font-mono text-white/70">Weeks<input name="p.weeks" inputMode="numeric" defaultValue={i?.weeks ? String(i.weeks) : ""} className={INPUT} /></label>
      <div className="flex gap-2 items-center">{i && <label className="text-sm font-mono text-white/70">Shown<select name="p.active" defaultValue={String(i.active)} className={INPUT}><option value="true" className="bg-gray-900">On</option><option value="false" className="bg-gray-900">Off</option></select></label>}<button className={i ? BTN_QUIET : BTN}>{i ? "Save" : "Add"}</button></div>
      <label className="text-sm font-mono text-white/70 md:col-span-7">What is included (shown on the proposal)<input name="p.detail" defaultValue={i?.detail ?? ""} className={INPUT} /></label>
    </Do>)
}
export default async function Prices({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<{ items: Item[]; services: Array<{ slug: string; title: string }> }>("admin_read", "prices"), searchParams])
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Prices</h1>
    <Notice q={q} />
    <Card title="Add a package or add-on"><Form services={r.services} /></Card>
    <Card title="Price list">{r.items.length ? r.items.map((i) => <div key={i.id}><p className="text-sm font-mono text-white pt-2">{i.name} <Badge tone={i.active ? "ok" : "muted"}>{i.active ? i.kind : "off"}</Badge> {[money(i.usd_cents, "usd"), money(i.cad_cents, "cad")].filter(Boolean).join(" / ")}</p><Form i={i} services={r.services} /></div>)
      : <Empty>No prices yet. Proposals can still be written line by line until our prices are entered here.</Empty>}</Card>
  </>)
}
