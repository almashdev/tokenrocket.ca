import 'server-only';
import { randomUUID } from 'node:crypto';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { URGENT_TEXT } from '@/emails/r2-templates';
import { runSignedCopies } from '../files';
import { hubPost } from '../hub';

// R2 jobs in the minute tick. The database decides who is told what (app.notify writes the emails); this sends the
// urgent texts through the hub's gateway on the shared line, signed with the person who leads the project.
interface Due { id: string; code: string; to: string; from: string; signature: string; vars: Record<string, unknown> }

export async function sendNoticeTexts(): Promise<{ sent: number }> {
  const due = await rpc<Due[]>('notice_texts_due', { p_limit: 20 });
  let sent = 0;
  for (const n of due) {
    const body = URGENT_TEXT[n.code]?.(n.vars, env.appUrl);
    if (!body) { await rpc('notice_texted', { p_id: n.id, p_ok: false, p_note: 'no text for this notice' }); continue; }
    try {
      await hubPost('/internal/v1/comms/text', { from_number_id: n.from, to: n.to, body: `${body} - ${n.signature}`.slice(0, 600), kind: 'transactional', idempotency_key: `notice:${n.id}:${randomUUID().slice(0, 8)}` });
      await rpc('notice_texted', { p_id: n.id, p_ok: true });
      sent++;
    } catch {
      // the hub is down or refused it: the email already went; the text is not retried later out of context
      await rpc('notice_texted', { p_id: n.id, p_ok: false, p_note: 'the phone line did not take it' });
    }
  }
  return { sent };
}

export const r2Jobs = () => rpc('r2_jobs');
export const staffDigests = () => rpc('staff_digests');
export const signedCopies = () => runSignedCopies();
