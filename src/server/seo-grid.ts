import 'server-only';
import type { PagePart } from '@almash/kit/src/seo/page-files.ts';
import { sharedRead } from '@almash/kit/db';
import { compareBases } from '@/lib/seo-grid/grid';
import { gridParts, type Bases } from '@/lib/seo-grid/parts';
import { seoSitemap } from '@/server/seo-pages';

/** The base pages of the grids: a service on a chain, its cost page, and the comparisons both of whose sides are pages. */
async function readBases(): Promise<Bases> {
  const rows = await seoSitemap(), services: string[] = [], costs: string[] = [], pages: Array<{ service: string; chain: string }> = [];
  for (const { path } of rows) {
    const m = /^\/(services|cost)\/([a-z][a-z0-9-]+)\/([a-z][a-z0-9-]+)$/.exec(path); if (!m) continue;
    if (m[1] === 'services') { services.push(path); pages.push({ service: m[2]!, chain: m[3]! }); } else costs.push(path);
  }
  return { services, costs, compares: compareBases(pages) };
}
/** One short read for every sitemap file, kept with the last good answer when the database is slow or down. */
export const gridBases = (): Promise<Bases> => sharedRead('seo_bases', readBases);
export const seoParts = async (): Promise<PagePart[]> => gridParts(await gridBases());
/** The site's own files, named before the counted ones in the first index. */
export const firstFiles = (notes: number): string[] => ['/sitemaps/pages.xml', ...(notes ? ['/sitemaps/notes.xml'] : [])];
