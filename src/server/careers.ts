import 'server-only';
import { FEED_TTL_MS, feedUrl, parseRoles, type Role } from '@/features/careers/feed';
import { env } from '@/lib/env';

// The central feed, kept ten minutes. On any failure the page shows a link to the central careers page; a failure is
// remembered for one minute so a hub outage is not asked about on every view.
let kept: { at: number; roles: Role[] | null } | undefined;
export async function openRoles(now = Date.now()): Promise<{ roles: Role[]; reachable: boolean }> {
  if (kept && now - kept.at < (kept.roles ? FEED_TTL_MS : 60_000)) return { roles: kept.roles ?? [], reachable: !!kept.roles };
  let roles: Role[] | null = null;
  try {
    const url = feedUrl(env.careersFeedUrl);
    const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(4000), cache: 'no-store' });
    if (r.ok) roles = parseRoles(await r.json(), new URL(url).origin);
  } catch { roles = null; }
  kept = { at: now, roles };
  return { roles: roles ?? [], reachable: !!roles };
}
