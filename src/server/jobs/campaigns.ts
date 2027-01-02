import 'server-only';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { renderEmail } from '@/emails/templates';
import { emailContext } from '../email-pipeline';
import { unsubscribeUrl } from '../unsubscribe-token';

interface Row { campaign_id: string; email: string; name: string | null; subject: string; body: string; button_label: string | null; button_path: string | null }
/** The email an Admin scheduled (0164), a few people a minute. The database says who and how many: half of the day's limit at most,
 *  shared with the greetings. Without the mailing address or the secret of the unsubscribe link it only tidies. */
export async function campaignsJob(): Promise<{ queued: number; failed: number }> {
  const room = await rpc<number | null>('greeting_room'), secret = env.unsubscribeSecret, ctx = await emailContext();
  const ready = room !== null && !!secret && !!ctx.mailingAddress?.trim();
  const rows = await rpc<Row[]>('campaign_next', { p_limit: ready ? Math.min(25, room) : 0 });
  let queued = 0, failed = 0;
  for (const { campaign_id, email, ...words } of rows) {
    try {
      const unsubscribe = unsubscribeUrl(env.appUrl, email, secret!), m = renderEmail('campaign', words, { ...ctx, unsubscribeUrl: unsubscribe })!;
      if (await rpc<boolean>('campaign_queue', { p_campaign: campaign_id, p_email: email, p_subject: m.subject, p_html: m.html, p_text: m.text, p_unsubscribe: unsubscribe })) queued++;
    } catch { failed++; }   // the person stays waiting and is tried again, five times at most
  }
  return { queued, failed };
}
