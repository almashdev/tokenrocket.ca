import 'server-only';
import { sharedRead } from '@almash/kit/db';
import { rpc } from './db/repo';
import type { SiteData } from './site-types';

// One cached read for every public page (kit sharedRead: five minutes fresh, last good copy for a day when the
// database is busy). While `next build` runs there is no database: pages are rendered on request instead.
// The count sits on globalThis because pages, server actions and route handlers are bundled apart and each holds its own
// copy of the cache: after freshSite() all of them read the database again (a withdrawn case study leaves every list at once).
const count = globalThis as typeof globalThis & { trSiteReads?: number };
export const freshSite = (): void => { count.trSiteReads = (count.trSiteReads ?? 0) + 1; };
export async function site(): Promise<SiteData> {
  return sharedRead<SiteData>(`site_public:${count.trSiteReads ?? 0}`, () => rpc<SiteData>('site_public'));
}
export * from './site-types';
