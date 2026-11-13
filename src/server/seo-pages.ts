import 'server-only';
import { cache } from 'react';
import { sharedRead } from '@almash/kit/db';
import { rpc } from '@/lib/db/repo';
import type { Family, SeoPage } from '@/features/seo-pages/types';

const SLUG = /^[a-z][a-z0-9-]{1,60}$/;
/** One read per page and request. A malformed address never reaches the database. */
export const seoPage = cache(async (family: Family, service: string, chain: string): Promise<SeoPage | { redirect: string } | null> => {
  if (!SLUG.test(service) || !SLUG.test(chain)) return null;
  return rpc<SeoPage | { redirect: string } | null>('seo_page', { p_family: family, p_service: service, p_chain: chain });
});
/** The programmatic pages that pass the gate, for the sitemap: read fresh (the route itself is cached an hour), so a page
 *  that stops passing leaves the sitemap at once. */
export const seoSitemap = (): Promise<Array<{ path: string; lastmod: string }>> => rpc<Array<{ path: string; lastmod: string }>>('seo_sitemap');
export const seoSpokes = (service: string): Promise<Array<{ path: string; label: string; family: Family }>> =>
  sharedRead(`seo_spokes:${service}`, () => rpc<Array<{ path: string; label: string; family: Family }>>('seo_spokes', { p_service: service }));
