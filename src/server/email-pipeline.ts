import 'server-only';
import { FakeSender, resendSender, runOutbox, sesConfig, sesSender, type MailSender, type OutboxRow, type Outcome, type Senders } from '@almash/kit/email';
import { env } from '@/lib/env';
import { rpc } from '@/lib/db/repo';
import { setting, site } from '@/lib/site';
import { renderEmail } from '@/emails/templates';
import type { EmailContext } from '@/emails/theme';
import { unsubscribeUrl } from './unsubscribe-token';

// Jobs (a code and its data) are rendered in the TokenRocket theme and moved to the outbox; due outbox rows are sent
// and the results written back. Transactional and staff mail: SES first, the fallback sender second. Marketing mail:
// the fallback sender only (owner rule), with one-click unsubscribe headers, never to an unsubscribed address.
interface Job { id: string; code: string; to_address: string; category: 'transactional' | 'marketing' | 'staff'; data: Record<string, unknown> }
interface Due {
  rows: OutboxRow[]; hard: string[]; unsub: string[]; ses_used: number; fallback_used: number; from: string; ses_enabled: boolean;
  ses_cap: number; fallback_cap: number; quiet_from: number; quiet_until: number; offset_minutes: number;
}

export const fakeMail = new FakeSender();
function senders(): Senders {
  if (env.emailMode === 'fake') return { ses: fakeMail };
  const ses = sesConfig(env.raw);
  return { ses: ses ? sesSender(ses) : undefined, resend: env.resendKey ? resendSender(env.resendKey) : undefined };
}

export async function renderJobs(limit = 25): Promise<number> {
  const jobs = await rpc<Job[]>('email_jobs_pending', { p_limit: limit });
  if (!jobs.length) return 0;
  const s = await site();
  const base: EmailContext = { appUrl: env.appUrl, legalName: setting(s, 'brand.legal_name'), mailingAddress: setting(s, 'brand.mailing_address'), deskEmail: setting(s, 'contact.desk_email') };
  let n = 0;
  for (const j of jobs) {
    const marketing = j.category === 'marketing';
    const unsub = marketing && env.unsubscribeSecret ? unsubscribeUrl(env.appUrl, j.to_address, env.unsubscribeSecret) : undefined;
    const r = renderEmail(j.code, j.data, { ...base, unsubscribeUrl: unsub, complianceNote: j.category === 'staff' ? undefined : setting(s, 'compliance.footer_note') });
    if (!r) { await rpc('email_job_skip', { p_job: j.id }); continue; }
    await rpc('email_enqueue', { p_job: j.id, p_subject: r.subject, p_html: r.html, p_text: r.text, p_unsubscribe_url: unsub ?? null, p_reply_to: j.category === 'staff' ? null : base.deskEmail || null });
    n++;
  }
  return n;
}

export async function sendDue(now = Date.now()): Promise<{ sent: number; outcomes: number }> {
  const due = await rpc<Due>('outbox_due', { p_limit: 50 });
  if (!due.rows.length) return { sent: 0, outcomes: 0 };
  const all = senders();
  const state = { now, sesUsedToday: due.ses_used, sesDailyCap: due.ses_cap, sesEnabled: due.ses_enabled, resendUsedToday: due.fallback_used, resendDailyCap: due.fallback_cap,
    quiet: { from: due.quiet_from, until: due.quiet_until, offsetMinutes: due.offset_minutes } };
  const plain = due.rows.filter((r) => r.category !== 'marketing');
  const marketing = due.rows.filter((r) => r.category === 'marketing');
  const outcomes: Outcome[] = await runOutbox(plain, due.from, all, { ...state, suppressed: new Set(due.hard) });
  // marketing goes through the fallback sender, presented to the kit runner as its only provider
  const fallback: MailSender | undefined = env.emailMode === 'fake' ? fakeMail : all.resend;
  if (marketing.length) {
    outcomes.push(...await runOutbox(marketing, due.from, { ses: fallback }, { ...state, sesUsedToday: due.fallback_used, sesDailyCap: due.fallback_cap, sesEnabled: true, suppressed: new Set([...due.hard, ...due.unsub]) }));
  }
  const write = outcomes.filter((o) => o.status !== 'held').map((o) => (o.status === 'sent' && marketing.some((m) => m.id === o.id) ? { ...o, provider: 'resend' } : o));
  if (write.length) await rpc('outbox_result', { p: write });
  return { sent: outcomes.filter((o) => o.status === 'sent').length, outcomes: write.length };
}
/** Render and send now: called right after a capture so the visitor's confirmation does not wait for the next tick. */
export async function kickEmail(): Promise<void> {
  try { await renderJobs(); await sendDue(); } catch { /* the minute tick sends what is left */ }
}
