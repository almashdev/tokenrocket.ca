import 'server-only';
import { runGreetings, type GreetingRow } from '@almash/kit/greetings/model';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { renderEmail } from '@/emails/templates';
import { emailContext } from '../email-pipeline';
import { unsubscribeUrl } from '../unsubscribe-token';

/** REQ-045: the greeting of today's holiday, a few people a minute. Nothing opens without the mailing address, the secret of the
 *  unsubscribe link and email being on; the database says how many may be written now (half of the day's limit at most). */
export async function greetingsJob(): Promise<unknown> {
  const room = await rpc<number | null>('greeting_room'), secret = env.unsubscribeSecret;
  if (room === null || !secret) return { queued: 0, failed: 0 };
  const ctx = await emailContext();
  if (!ctx.mailingAddress?.trim()) return { queued: 0, failed: 0 };   // the page cache may be older than the setting
  return runGreetings({
    open: () => rpc('greeting_open'),
    next: async (n) => (room > 0 ? rpc<GreetingRow[]>('greeting_next', { p_limit: Math.min(n, room) }) : []),
    queue: (row, words) => {
      const unsubscribe = unsubscribeUrl(env.appUrl, row.email, secret);
      const m = renderEmail('holiday_greeting', { ...words, solemn: row.solemn, partner: row.partner === true }, { ...ctx, unsubscribeUrl: unsubscribe })!;
      return rpc<boolean>('greeting_queue', { p_run: row.run_id, p_email: row.email, p_subject: m.subject, p_html: m.html, p_text: m.text, p_unsubscribe: unsubscribe });
    }
  });
}
