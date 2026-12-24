import 'server-only';
import { runGscSync, setWrittenPattern, type Begin, type GscSummary } from '@almash/kit/seo';
import { pickGsc } from '@/integrations/gsc/adapter';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { PLAYBOOKS, datesOf, playbookPath } from '@/features/playbooks';

// The pages this site writes and may write again: service pages, the programmatic families and the notes.
setWrittenPattern(/^\/(services|cost|notes|playbooks)\/[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)?$/);

/** The day's Search Console sync, when the database says it is due (connected, not done today, no try in the last hour). */
export async function gscJob(): Promise<GscSummary> {
  const g = await pickGsc();
  return runGscSync({
    // the fixtures need no stored token; the live sync reads it from the vault through gsc_begin
    begin: async () => { const r = await rpc<Begin>('gsc_begin'); const b = { ...r, content_dates: { ...r.content_dates, ...Object.fromEntries(PLAYBOOKS.map((p) => [playbookPath(p.slug), datesOf(p.slug).updated])) } }; return b.due && g.mode === 'fake' ? { ...b, refresh_token: 'fake-refresh-token' } : b; },
    finish: (p) => rpc('gsc_finish', { p }), token: g.token, fetch: g.fetch, base: env.appUrl, inspectRoom: 50
  });
}
