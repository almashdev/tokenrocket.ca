import 'server-only';
import { tick, type Job, type TickResult } from '@almash/kit/platform';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { renderJobs, sendDue } from '../email-pipeline';
import { chainFeedJob } from './chain-feed';
import { gscJob } from './gsc';
import { cryptoWatchJob } from './crypto';
import { pushJob } from './push';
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
}

export const JOBS: Job[] = [
  { name: 'database', every: 1, run: () => rpc('tick_minute') },
  { name: 'alert_emails', every: 1, run: () => rpc('site_alert_emails') },
  { name: 'email_render', every: 1, run: () => renderJobs(50) },
  { name: 'email_send', every: 1, run: () => sendDue() },
  // posts every payment and refund to the books once, and queues the monthly statement on the 1st (Toronto time)
  { name: 'ledger', every: 1, run: () => rpc('ledger_sweep', { p_limit: 500 }) },
  // digests of held notices, stale and failed mail, and next month's social plan (from the 20th)
  { name: 'digests', every: 15, run: async () => { await rpc('notify_digest_sweep'); await rpc('comms_sweep'); await rpc('social_plan_sweep'); } },
  { name: 'push', every: 1, run: pushJob },
  { name: 'indexnow', every: 5, run: indexNow },
  // asks the database every ten minutes whether the day's sync is due; a failed sync raises its own alert there
  { name: 'search_console', every: 10, run: gscJob },
  { name: 'chain_feed', every: 60, run: chainFeedJob },
  // R2: proposal reminders and expiry, overdue invoices, late milestones and the nightly data check; certified copies
  // of signed statements; the daily digest per role (the database keeps it to once a day)
  { name: 'projects', every: 5, run: r2Jobs },
  { name: 'signed_copies', every: 1, run: signedCopies },
  // crypto payments: rate windows, the chain watcher, confirmations and credit
  { name: 'crypto_watch', every: 1, run: cryptoWatchJob },
  { name: 'staff_digests', every: 15, run: staffDigests }
];
/** `only` runs one job by name whatever the minute (the scheduler never passes it; a person with the secret may, to run a job now). */
export async function runTick(now = new Date(), only?: string | null): Promise<TickResult[]> {
  const results = only ? await tick(JOBS.filter((j) => j.name === only).map((j) => ({ ...j, every: 1, dailyAt: undefined })), now) : await tick(JOBS, now);
  // a failure raises one site alert per job (emailed to the desk); the next success clears it
  for (const r of results) await rpc('job_report', { p_name: r.name, p_ok: r.ok, p_error: r.error ?? null }).catch(() => {});
  return results;
}
