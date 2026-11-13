import 'server-only';
import { sharedRead } from '@almash/kit/db';
import { rpc } from './db/repo';
import type { SiteData } from './site-types';

// One cached read for every public page (kit sharedRead: five minutes fresh, last good copy for a day when the
// database is busy). While `next build` runs there is no database: pages are rendered on request instead.
export async function site(): Promise<SiteData> {
  return sharedRead<SiteData>('site_public', () => rpc<SiteData>('site_public'));
}
export * from './site-types';
