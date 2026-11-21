import 'server-only';
import { rpc } from '@/lib/db/repo';

// Phone alerts for the native app, through Expo's push service (it carries them over APNs and FCM). The database decides
// who is due (their push choice, quiet hours, a 6 hour freshness limit); this job sends and reports back. A token Expo
// says is gone is removed, and the client gets one email that app alerts stopped. No phone numbers or message text leave
// here: the alert says what kind of update it is and to open the app.
interface Due { notice_id: string; token: string; title: string; body: string; path: string }
export async function pushJob(): Promise<{ sent: number; dead: number }> {
  const due = await rpc<Due[]>('push_due', { p_limit: 50 });
  if (!due.length) return { sent: 0, dead: 0 };
  const res = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(10_000),
    body: JSON.stringify(due.map((d) => ({ to: d.token, title: d.title, body: d.body, sound: null, data: { path: d.path } }))) });
  if (!res.ok) throw new Error(`push service answered ${res.status}`);
  const tickets = ((await res.json()) as { data?: Array<{ status?: string; details?: { error?: string } }> }).data ?? [];
  const sent = new Set<string>(), ok: string[] = [], dead: string[] = [];
  due.forEach((d, i) => {
    const t = tickets[i];
    if (t?.status === 'ok') { sent.add(d.notice_id); ok.push(d.token); }
    else if (t?.details?.error === 'DeviceNotRegistered') { dead.push(d.token); sent.add(d.notice_id); }
  });
  await rpc('push_done', { p: { sent: [...sent], ok, dead } });
  return { sent: ok.length, dead: dead.length };
}
