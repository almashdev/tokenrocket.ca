import { BOX, BTN, H1, H2, INPUT, Said } from "@/features/account/ui"
import { rpc } from "@/lib/db/repo"
import { requireClient } from "@/server/client-session"
import { notifySave } from "@/server/actions/client"

interface Prefs { topics: Array<{ topic: string; label: string; locked: boolean; email: boolean; push: boolean }>; quiet_from: number | null; quiet_to: number | null; frequency: string }
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hour = (h: number) => `${String(h).padStart(2, "0")}:00`

// Which emails and app alerts a client gets, when, and how often. Invoices, receipts, payment instructions, agreements and
// sign-in links are locked: they always arrive.
export default async function Notifications({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const c = await requireClient("/account/notifications")
  const [q, p] = await Promise.all([searchParams, rpc<Prefs>("client_notify_get", { p_client: c.id })])
  const sel = `${INPUT} min-w-28`
  return (<>
    <h1 className={H1}>Notifications</h1>
    <Said q={q} />
    <form action={notifySave} className="space-y-6">
      <section className={BOX} aria-labelledby="what"><h2 id="what" className={H2}>What we tell you about</h2>
        <p className="font-mono text-sm text-white/80">Pick what you want, by email and in the app. Locked items always reach you, because they are about money, agreements or your sign-in.</p>
        <div className="overflow-x-auto"><table className="w-full text-sm font-mono text-white/80"><thead><tr className="text-left text-white/60"><th className="py-2 pr-4">Topic</th><th className="py-2 pr-4">Email</th><th className="py-2">App</th></tr></thead>
          <tbody>{p.topics.map((t) => <tr key={t.topic} className="border-t border-white/10"><td className="py-2 pr-4">{t.label}{t.locked ? <span className="text-white/50"> (always sent)</span> : null}</td>
            <td className="py-2 pr-4"><input type="checkbox" role="switch" className="switch" name="email" value={t.topic} defaultChecked={t.email || t.locked} disabled={t.locked} aria-label={`${t.label} by email`} /></td>
            <td className="py-2"><input type="checkbox" role="switch" className="switch" name="push" value={t.topic} defaultChecked={t.push || t.locked} disabled={t.locked} aria-label={`${t.label} in the app`} /></td></tr>)}</tbody></table></div>
      </section>
      <section className={BOX} aria-labelledby="when"><h2 id="when" className={H2}>When</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1 font-mono text-sm text-white/80"><span>How often</span><select name="frequency" defaultValue={p.frequency} className={sel}><option value="instant" className="bg-gray-900">As it happens</option><option value="daily" className="bg-gray-900">One email a day</option><option value="weekly" className="bg-gray-900">One email a week</option></select></label>
          <label className="space-y-1 font-mono text-sm text-white/80"><span>Quiet from</span><select name="quiet_from" defaultValue={p.quiet_from ?? ""} className={sel}><option value="" className="bg-gray-900">No quiet hours</option>{HOURS.map((h) => <option key={h} value={h} className="bg-gray-900">{hour(h)}</option>)}</select></label>
          <label className="space-y-1 font-mono text-sm text-white/80"><span>Quiet until</span><select name="quiet_to" defaultValue={p.quiet_to ?? ""} className={sel}><option value="" className="bg-gray-900">No quiet hours</option>{HOURS.map((h) => <option key={h} value={h} className="bg-gray-900">{hour(h)}</option>)}</select></label>
        </div>
        <p className="font-mono text-xs text-white/60">Times are Toronto time. A daily or weekly digest arrives at 08:00 (Mondays for weekly). Locked items ignore these settings.</p>
        <button data-bm="primary" className={BTN}>Save notifications</button>
      </section>
    </form>
  </>)
}
