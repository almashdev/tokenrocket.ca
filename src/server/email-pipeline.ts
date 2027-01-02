import 'server-only';
import { FakeSender, runOutbox, sesConfig, sesSender, type MessageCategory, type OutboxRow, type Senders } from '@almash/kit/email';
import { env } from '@/lib/env';
import { rpc } from '@/lib/db/repo';
import { setting, site } from '@/lib/site';
import { CATALOGUE, renderEmail } from '@/emails/templates';
import type { EmailContext } from '@/emails/theme';
import { unsubscribeUrl } from './unsubscribe-token';
import { inviteFile, withInvite, type Invite } from './invite-ics';

// Jobs (a code and its data) are rendered in the TokenRocket theme and moved to the outbox; due outbox rows are sent
// and the results written back. Every category goes through Amazon SES (kit 0.4), with one-click unsubscribe headers,
// never to an unsubscribed address.
interface Job { id: string; code: string; to_address: string; category: MessageCategory; data: Record<string, unknown> }
interface Due {
  /** `invite`: the facts of a calendar invitation (0166), for its file */
  rows: Array<OutboxRow & { invite?: Invite | null }>; hard: string[]; unsub: string[]; ses_used: number; fallback_used: number; from: string; ses_enabled: boolean;
  ses_cap: number; fallback_cap: number; quiet_from: number; quiet_until: number; offset_minutes: number; transactional_fallback: boolean;
}

const NO_SERVICE = 'Amazon SES is switched off, not set up, or its limit for today is used.';
export const fakeMail = new FakeSender();
function senders(): Senders {
  if (env.emailMode === 'fake') return { ses: fakeMail };
  const ses = sesConfig(env.raw);
  return { ses: ses ? sesSender(ses) : undefined };
}

/** What the theme puts on every email: the company, its address and the desk. */
export async function emailContext(): Promise<EmailContext & { complianceNote: string }> {
  const s = await site();
  return { appUrl: env.appUrl, legalName: setting(s, 'brand.legal_name'), mailingAddress: setting(s, 'brand.mailing_address'), deskEmail: setting(s, 'contact.desk_email'), complianceNote: setting(s, 'compliance.footer_note') };
}
/** One of the emails of a document to sign, written and queued in one step: the link opens the document, so it never waits in a
 *  job row and the outbox forgets it once it is sent (app.sign_tell). False when the address bounced or complained. */
export async function queueDocumentEmail(code: string, to: string, data: Record<string, unknown>, dedupe: string, doc: { id?: string; number?: string; title?: string }): Promise<boolean> {
  const { complianceNote, ...base } = await emailContext(), r = renderEmail(code, data, { ...base, complianceNote: code.startsWith('staff_') ? undefined : complianceNote });
  return r ? rpc<boolean>('sign_tell', { p_code: code, p_to: to, p_subject: r.subject, p_html: r.html, p_text: r.text, p_dedupe: dedupe, p_doc: doc }) : false;
}

export async function renderJobs(limit = 25): Promise<number> {
  const jobs = await rpc<Job[]>('email_jobs_pending', { p_limit: limit });
  if (!jobs.length) return 0;
  const { complianceNote, ...base } = await emailContext();
  let n = 0;
  for (const j of jobs) {
    const marketing = j.category === 'marketing';
    const unsub = marketing && env.unsubscribeSecret ? unsubscribeUrl(env.appUrl, j.to_address, env.unsubscribeSecret) : undefined;
    const r = renderEmail(j.code, j.data, { ...base, unsubscribeUrl: unsub, complianceNote: j.category === 'staff' ? undefined : complianceNote });
    // a job whose category is not the one its template declares is never sent on a guess
    if (!r || (CATALOGUE as Record<string, { category: string }>)[j.code]?.category !== j.category) { await rpc('email_job_skip', { p_job: j.id }); continue; }
    await rpc('email_enqueue', { p_job: j.id, p_subject: r.subject, p_html: r.html, p_text: r.text, p_unsubscribe_url: unsub ?? null, p_reply_to: j.category === 'staff' ? null : base.deskEmail || null });
    n++;
  }
  return n;
}

export async function sendDue(now = Date.now()): Promise<{ sent: number; outcomes: number }> {
  const due = await rpc<Due>('outbox_due', { p_limit: 50 });
  if (!due.rows.length) return { sent: 0, outcomes: 0 };
  let used = due.ses_used;
  const run = async (rows: OutboxRow[], by: Senders) => {
    const o = await runOutbox(rows, due.from, by, { now, suppressed: new Set(due.hard), unsubscribed: new Set(due.unsub),
      sesUsedToday: used, sesDailyCap: due.ses_cap, sesEnabled: due.ses_enabled,
      quiet: { from: due.quiet_from, until: due.quiet_until, offsetMinutes: due.offset_minutes } });
    used += o.filter((x) => x.status === 'sent').length;
    return o;
  };
  const plain = due.rows.filter((r) => !r.invite), by = senders(), outcomes = plain.length ? await run(plain, by) : [];
  // a calendar invitation leaves alone, with its file: joined with another email a calendar does not find it
  for (const r of due.rows) if (r.invite) {
    // a file that cannot be made fails alone: the results of the others are still written, or they would leave again
    try { outcomes.push(...await run([r], withInvite(by, inviteFile(r.invite, { to: r.to, from: due.from, appUrl: env.appUrl })))); }
    catch { outcomes.push({ id: r.id, status: 'failed', error: 'The calendar file could not be made' }); }
  }
  // mail no service can take keeps the reason, so self-healing sees it and tells the Admins (0121)
  const write = outcomes.flatMap<Record<string, unknown>>((o) => (o.status !== 'held' ? [o] : o.reason === 'no_provider' ? [{ ...o, reason: NO_SERVICE }] : []));
  if (write.length) await rpc('outbox_result', { p: write });
  return { sent: outcomes.filter((o) => o.status === 'sent').length, outcomes: write.length };
}
/** Render and send now: called right after a capture so the visitor's confirmation does not wait for the next tick. */
export async function kickEmail(): Promise<void> {
  try { await renderJobs(); await sendDue(); } catch { /* the minute tick sends what is left */ }
}
