import 'server-only';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { parseFcmAccount, phoneAlertsRefused, sendFcm, type FcmDue, type FcmOutcome } from '@almash/kit/push';

// Phone alerts for the native app, through Firebase Cloud Messaging (APNs for iPhone sits behind Firebase). The database
// decides who is due (their push choice, quiet hours, a 6 hour freshness limit); this job sends and reports back. The
// phones register their Firebase token. A token Firebase says is gone is removed, and the client gets one email that app
// alerts stopped. No phone numbers or message text leave here: the alert says what kind of update it is and to open the app.
// Without FCM_SERVICE_ACCOUNT, production waits (the notices stay due for 6 hours); elsewhere a fake accepts every alert.
interface Due { notice_id: string; token: string; platform?: string; title: string; body: string; path: string }

function sender(): ((d: FcmDue) => Promise<FcmOutcome>) | null {
  const acc = parseFcmAccount(env.fcmServiceAccount);
  if (acc) return (d) => sendFcm(d, acc, { name: 'TokenRocket', color: '#EF4444', refresh: true });
  if (env.isProd) return null;
  return async (d) => (d.token.startsWith('gone-') ? { outcome: 'gone' } : d.token.startsWith('refuse-') ? { outcome: 'refused', error: '400 INVALID_ARGUMENT' } : { outcome: 'sent' });
}

/** Firebase or Apple refuses our keys: the job fails, so self-healing tells the Admins and closes that by itself once an alert goes. */
function stopWhenRefused(): void { const why = phoneAlertsRefused(); if (why) throw new Error(why); }

export async function pushJob(): Promise<{ sent: number; dead: number; waiting?: boolean }> {
  const send = sender(), due = await rpc<Due[]>('push_due', { p_limit: 50 });
  // a phone waits for an alert nobody can send: the job fails, so the Admins hear of it (no phone waiting: nothing to say)
  if (!send && due.length) throw new Error('PhoneAlertsNotSetUp');
  if (!send) return { sent: 0, dead: 0, waiting: true };
  if (!due.length) { stopWhenRefused(); return { sent: 0, dead: 0 }; }
  const closed = new Set<string>(), ok: string[] = [], dead: string[] = [];
  for (const d of due) {
    const r = await send({ token: d.token, platform: d.platform ?? null, payload: { title: d.title, body: d.body, url: d.path, tag: d.notice_id, code: 'notice' } });
    if (r.outcome === 'sent') { closed.add(d.notice_id); ok.push(d.token); }
    else if (r.outcome === 'gone') { dead.push(d.token); closed.add(d.notice_id); }
    else if (r.outcome === 'refused') closed.add(d.notice_id);   // Firebase will never take this one: close it so it is not retried for 6 hours
    // 'retry' stays due and is tried again on the next tick
  }
  await rpc('push_done', { p: { sent: [...closed], ok, dead } });
  stopWhenRefused();
  return { sent: ok.length, dead: dead.length };
}
