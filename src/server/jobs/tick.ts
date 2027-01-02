import 'server-only';
import { tick, type Job, type TickResult } from '@almash/kit/platform';
import { tickWithHeal } from '@almash/kit/heal';
import { adminDigest, type DigestLine } from '@almash/kit/email';
import { Resolver } from 'node:dns/promises';
import { checkPageDomains } from '@almash/kit/personal-page/domains';
import { rpc, rpcRows } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';
import { env } from '@/lib/env';
import { renderJobs, sendDue } from '../email-pipeline';
import { chainFeedJob } from './chain-feed';
import { greetingsJob } from './greetings';
import { campaignsJob } from './campaigns';
import { gscJob } from './gsc';
import { cryptoWatchJob } from './crypto';
import { payPageJob } from './pay-page';
import { pushJob } from './push';
import { glanceJob } from '../glance';
import { dropBugPictures, dropProjectFiles } from '../files';
import { runNotes } from '../notes';
import { signDocs } from '../sign-docs';
import { r2Jobs, signedCopies, staffDigests } from './r2';

// The minute tick (POST /api/tick, called by the server's scheduler with a shared secret). One failing job never
// stops the next; errors are named, not detailed.
async function indexNow(): Promise<void> {
  const q = await rpc<{ key: string | null; paths: string[] }>('indexnow_take', { p_limit: 100 });
  if (!q.key || !/^[a-f0-9-]{8,128}$/i.test(q.key) || !q.paths.length || !env.isProd) return;
  const host = new URL(env.appUrl).host;
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ host, key: q.key, keyLocation: `${env.appUrl}/indexnow.txt`, urlList: q.paths.map((p) => env.appUrl + (p === '/' ? '/' : p)) }) });
  await rpc('indexnow_done', { p_paths: q.paths, p_status: r.status });
  if (!r.ok) throw new Error(`IndexNow ${r.status}`);   // the pages wait for the next try, and the job says so
}

/** The DNS records of the own domains of personal pages (REQ-115): most minutes there is none to look at. */
const pageDomains = () => { const dns = new Resolver({ timeout: 3000, tries: 1 }); return checkPageDomains({ rpc: <T>(fn: string, args?: Record<string, unknown>) => rpc<T>(fn as RpcName, args ?? {}) }, (name) => dns.resolveTxt(name)); };

export const JOBS: Job[] = [
  { name: 'database', every: 1, run: () => rpc('tick_minute') },
  { name: 'lead_follow', every: 5, run: () => rpc('lead_follow') },   // forms left unfinished (0118)
  // REQ-150 (0141): a lead nobody takes is told again, a hot one at once; saved enquiries and prices of changes are brought back once
  { name: 'lead_alerts', every: 1, run: () => rpc('lead_alerts') },
  { name: 'enquiry_remind', every: 15, run: () => rpc('enquiry_remind') },
  { name: 'change_answers', every: 15, run: () => rpc('change_answers') },
  { name: 'offers', every: 60, run: () => rpc('offers_run') },
  { name: 'alert_emails', every: 1, run: () => rpc('site_alert_emails') },
  { name: 'email_render', every: 1, run: () => renderJobs(50) },
  // REQ-045 (0119): on a holiday, one greeting to each client who agreed to marketing email
  { name: 'greetings', every: 1, run: greetingsJob },
  // 0166: the marketing email an Admin scheduled
  { name: 'campaigns', every: 1, run: campaignsJob },
  { name: 'email_send', every: 1, run: () => sendDue() },
  // posts every payment and refund to the books once, and queues the monthly statement on the 1st (Toronto time)
  { name: 'ledger', every: 1, run: () => rpc('ledger_sweep', { p_limit: 500 }) },
  // digests of held notices, stale and failed mail, and next month's social plan (from the 20th)
  { name: 'digests', every: 15, run: async () => { await rpc('notify_digest_sweep'); await rpc('comms_sweep'); await rpc('social_plan_sweep'); } },
  { name: 'push', every: 1, run: pushJob },
  // pages of staff that opened slowly yesterday (0157): one To do for Admin at most
  { name: 'slow_pages', every: 60, run: () => rpc('slow_pages_tick') },
  // the Lock Screen card of a payment in progress (0091)
  { name: 'glance', every: 1, run: glanceJob },
  // live chats the visitor left close by themselves
  { name: 'chat_close', every: 1, run: () => rpc('job_chat_auto_close') },
  // REQ-108 (0061): a chat or project message with no reply in 10 minutes opens one To do
  { name: 'reply_watch', every: 1, run: () => rpc('reply_watch') },
  // REQ-103 (0063): Lens keeps its days and drops old page copies and live frames
  { name: 'lens', every: 60, run: () => rpc('lens_housekeeping') },
  // REQ-112 (0082): the live map forgets a visit after 8 days
  { name: 'live_map', every: 60, run: () => rpc('visit_live_purge') },
  // REQ-112: pictures of a bug report that was never sent go after 8 days
  { name: 'bug_pictures', every: 60, run: dropBugPictures },
  // 0165: client files after the months in Settings (off at first), with a To do 14 days before; and the files of a deleted account
  { name: 'project_files', every: 60, run: dropProjectFiles },
  { name: 'indexnow', every: 5, run: indexNow },
  // asks the database every ten minutes whether the day's sync is due; a failed sync raises its own alert there
  { name: 'search_console', every: 10, run: gscJob },
  { name: 'chain_feed', every: 60, run: chainFeedJob },
  // R2: proposal reminders and expiry, overdue invoices, late milestones and the nightly data check; certified copies
  // of signed statements; the daily digest per role (the database keeps it to once a day)
  { name: 'projects', every: 5, run: r2Jobs },
  { name: 'signed_copies', every: 1, run: signedCopies },
  // documents to sign (REQ-112): the signed copies and their emails, PDFs of withdrawn ones, and a daily look at the signatures
  { name: 'sign_copies', every: 1, run: () => signDocs.copies() },
  { name: 'sign_files', every: 60, run: () => signDocs.clearFiles() },
  { name: 'sign_check', dailyAt: '03:45', run: () => signDocs.check() },
  // 0171: who has not signed is reminded 2, 5 and 10 days after the first email, then the desk gets one To do
  { name: 'sign_chase', dailyAt: '09:20', run: () => signDocs.chase() },
  // crypto payments: rate windows, the chain watcher, confirmations and credit
  { name: 'crypto_watch', every: 1, run: cryptoWatchJob },
  // the page where a client pays: nothing added, no protection gone (0121)
  { name: 'pay_page', every: 60, run: payPageJob },
  // 0166: the days of a project in the calendar of the person who leads it
  { name: 'staff_invites', every: 1, run: () => rpc('staff_invites_sync') },
  { name: 'staff_digests', every: 15, run: staffDigests },
  { name: 'page_domains', every: 5, run: pageDomains },
  { name: 'notes', every: 60, run: () => runNotes() },
  // ported from carmacars release 50 (0043): crash To dos with no report for 24 hours close; the Admins' daily email from 07:00
  { name: 'crash_sweep', every: 60, run: () => rpc('crash_todos_sweep') },
  { name: 'admin_digest', every: 15, run: () => sendAdminDigests() }
];

/** The Admin's daily email (kit sql/admin-email-quiet.sql.tmpl): one per Admin with lines waiting, from 07:00 Toronto,
 *  queued as the email job admin_digest and rendered in the TokenRocket theme. */
export async function sendAdminDigests(): Promise<number> {
  const due = await rpcRows<{ staff_id: string; email: string; name: string; lines: DigestLine[] }>('admin_digest_due');
  for (const d of due) {
    const m = adminDigest(d.lines, `${env.appUrl}/admin`);
    await rpc('admin_digest_queue', { p_staff: d.staff_id, p_to: d.email, p_vars: { name: d.name, items: m.items, count: m.items.reduce((t, i) => t + 1 + i.more, 0), url: '/admin' }, p_ids: m.ids });
  }
  return due.length;
}
/** `only` runs one job by name whatever the minute (the scheduler never passes it; a person with the secret may, to run a job now). */
export async function runTick(now = new Date(), only?: string | null): Promise<TickResult[]> {
  // self-healing (0043): each result is reported, a job a fix asked for runs again once, then the engine runs
  const heal = { report: (r: TickResult[], plan: string[]) => rpc<string[]>('heal_tick_report', { p: [{ plan }, ...r.map((x) => ({ name: x.name, ok: x.ok, error: x.error }))] }), heal: () => rpc('job_heal') };
  const results = only ? await tick(JOBS.filter((j) => j.name === only).map((j) => ({ ...j, every: 1, dailyAt: undefined })), now) : await tickWithHeal(JOBS, heal, now, undefined, 'tokenrocket', JOBS);
  // a failure raises one site alert per job (emailed to the desk); the next success clears it
  for (const r of results) await rpc('job_report', { p_name: r.name, p_ok: r.ok, p_error: r.error ?? null }).catch(() => {});
  return results;
}
