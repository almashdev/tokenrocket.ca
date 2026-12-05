import 'server-only';
import { seoSitemap } from '@/server/seo-pages';
import { compareBases, type Family } from '@/lib/seo-grid/grid';

/** The three sitemap families of the grid, built from the base pages that pass the quality gate (app.seo_sitemap): a grid page is
 *  listed only when its base page is, so a base page that stops passing takes all its variants out of the sitemaps at once. */
export interface GridFamilies { tr1: Family; tr4: Family; compare: Family; lastmod: Map<string, string> }
export async function gridFamilies(): Promise<GridFamilies> {
  const rows = await seoSitemap();
  const lastmod = new Map<string, string>(); const pages: Array<{ service: string; chain: string }> = [];
  const tr1: string[] = [], tr4: string[] = [];
  for (const r of [...rows].sort((a, b) => (a.path < b.path ? -1 : 1))) {
    const m = /^\/(services|cost)\/([a-z][a-z0-9-]+)\/([a-z][a-z0-9-]+)$/.exec(r.path); if (!m) continue;
    lastmod.set(r.path, r.lastmod);
    if (m[1] === 'services') { tr1.push(r.path); pages.push({ service: m[2]!, chain: m[3]! }); } else tr4.push(r.path);
  }
  return { tr1: { name: 'tr1', bases: tr1, stages: true }, tr4: { name: 'tr4', bases: tr4, stages: true }, compare: { name: 'compare', bases: compareBases(pages), stages: false }, lastmod };
}
