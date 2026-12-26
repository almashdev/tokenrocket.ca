import 'server-only';
import { comparePage } from '@/features/seo-pages/compare-view';
import { cryptoPage } from '@/features/seo-pages/crypto-view';
import { gridCtx, gridPage } from '@/features/seo-pages/view';
import { parseMods } from '@/lib/seo-grid/grid';
import { isCore, placeBySlug } from '@/lib/seo-grid/places';
import { found } from './found';
import { seoPage } from './seo-pages';

const FAMILY = /^\/(services|cost|compare|crypto|in)\/./;
/** The page is weak, and still answers at this address by itself: none that is gone, moved or written another way, and none a sitemap lists already. */
async function stands(path: string): Promise<boolean> {
  const [, top = '', a = '', b = '', ...rest] = path.split('/');
  if (top === 'in') return !b && !!placeBySlug(a) && !isCore(a);
  if (top === 'crypto') { const x = cryptoPage(a, [b, ...rest].filter(Boolean)); return !!x && !x.indexable && x.path === path; }
  if (top === 'compare') { const x = await comparePage([a, b, ...rest].filter(Boolean)); return !!x && !x.indexable && x.path === path; }
  if (!b) return false; // a service's own page is a fixed page
  const m = parseMods(rest), c = m && gridCtx(m), d = c ? await seoPage(top === 'cost' ? 'tr4' : 'tr1', a, b) : null;
  if (!m || !c || !d || 'redirect' in d) return false;
  const g = gridPage(d, m, c); return !g.indexable && g.path === path;
}
/** The found pages for the sitemap, the most found first. */
export async function foundUrls(): Promise<string[]> {
  const list = (await found.list()).filter((p) => FAMILY.test(p)).slice(0, 1000), out: string[] = [];
  for (let i = 0; i < list.length; i += 20) {   // twenty at a time: the database serves people too
    const part = list.slice(i, i + 20), ok = await Promise.all(part.map((p) => stands(p).catch(() => false)));
    out.push(...part.filter((_, n) => ok[n]));
  }
  return out;
}
