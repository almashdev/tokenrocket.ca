import { BTN, Card, Do, INPUT, Notice } from "@/features/portal/ui"
import { door } from "@/server/staff-session"

export const metadata = { title: "My notifications" }

interface Prefs { topics: Array<{ topic: string; label: string; locked: boolean; email: boolean; push: boolean }>; quiet_from: number | null; quiet_to: number | null; frequency: string }
const HOURS = Array.from({ length: 24 }, (_, h) => h)

// A staff member's own notification choices: topics by email and app, quiet hours, and instant, daily or weekly. The
// daily digest and sign-in links are locked. Times are Toronto time.
export default async function StaffNotifications({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const [q, p] = await Promise.all([searchParams, door<Prefs>("staff_read", "notify_prefs", {})])
  const sel = `${INPUT} w-40`
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">My notifications</h1>
    <Notice q={q} />
    <Card title="What reaches me">
      <Do name="notify_prefs_set" back="/staff/notifications" className="space-y-4">
        <div className="overflow-x-auto"><table className="w-full text-sm font-mono text-white/80"><thead><tr className="text-left text-white/60"><th className="py-2 pr-4">Topic</th><th className="py-2 pr-4">Email</th><th className="py-2">App</th></tr></thead>
          <tbody>{p.topics.map((t) => <tr key={t.topic} className="border-t border-white/10"><td className="py-2 pr-4">{t.label}{t.locked ? " (always sent)" : ""}</td>
            <td className="py-2 pr-4"><input type="checkbox" role="switch" className="switch" name="p.email_topics" value={t.topic} defaultChecked={t.email || t.locked} disabled={t.locked} aria-label={`${t.label} by email`} /></td>
            <td className="py-2"><input type="checkbox" role="switch" className="switch" name="p.push_topics" value={t.topic} defaultChecked={t.push || t.locked} disabled={t.locked} aria-label={`${t.label} in the app`} /></td></tr>)}</tbody></table></div>
        <div className="flex flex-wrap gap-3">
          <label className="text-sm font-mono text-white/70">How often<select name="p.frequency" defaultValue={p.frequency} className={`${sel} mt-1`}><option value="instant" className="bg-gray-900">As it happens</option><option value="daily" className="bg-gray-900">One email a day</option><option value="weekly" className="bg-gray-900">One email a week</option></select></label>
          <label className="text-sm font-mono text-white/70">Quiet from<select name="p.quiet_from:int" defaultValue={p.quiet_from ?? ""} className={`${sel} mt-1`}><option value="" className="bg-gray-900">None</option>{HOURS.map((h) => <option key={h} value={h} className="bg-gray-900">{String(h).padStart(2, "0")}:00</option>)}</select></label>
          <label className="text-sm font-mono text-white/70">Quiet until<select name="p.quiet_to:int" defaultValue={p.quiet_to ?? ""} className={`${sel} mt-1`}><option value="" className="bg-gray-900">None</option>{HOURS.map((h) => <option key={h} value={h} className="bg-gray-900">{String(h).padStart(2, "0")}:00</option>)}</select></label>
        </div>
        <button data-bm="primary" className={BTN}>Save</button>
      </Do>
    </Card>
  </>)
}
