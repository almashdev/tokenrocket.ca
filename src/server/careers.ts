import 'server-only';
import { sharedRead } from '@almash/kit/db';
import { setting, site } from '@/lib/site';
import { parseRoles, type Role } from '@/features/careers/feed';

/** The central feed, cached five minutes with a last good copy. Unreachable: the page says so and links to the central page. */
export async function openRoles(): Promise<{ roles: Role[]; reachable: boolean }> {
  try {
    return await sharedRead('careers_roles', async () => {
      const url = setting(await site(), 'careers.feed_url');
      if (!/^https:\/\//.test(url)) return { roles: [], reachable: false };
      const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(4000), cache: 'no-store' });
      if (!r.ok) throw new Error(`feed ${r.status}`);
      return { roles: parseRoles(await r.json()), reachable: true };
    });
  } catch { return { roles: [], reachable: false }; }
}
