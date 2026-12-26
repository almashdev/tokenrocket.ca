import { crossed, type PagePart } from '@almash/kit/src/seo/page-files.ts';
import { PER_COIN, coinPageAt, coinsByReach } from './crypto.ts';
import { STAGE_VARIANTS, USE_VARIANTS } from './grid.ts';
import { coinGridPlaces, servedPlaces, serviceGridPlaces } from './places.ts';

// Every page of the grids as sitemap files worked out from their number (kit seo/page-files, platform REQ-134). Nothing is stored; the
// limits are the pages' own (inCoinGrid, inServiceGrid), so an address in a file always answers. The strongest files come first: the
// pages with no place, then every page in every place, the largest place first.
export interface Bases { services: readonly string[]; costs: readonly string[]; compares: readonly string[] }
/** The base pages themselves are in /sitemaps/pages.xml with the day they changed; these are the pages built on them. */
export function gridParts(b: Bases): PagePart[] {
  const coins = coinsByReach().map((c) => c.slug), hubs = servedPlaces(), at = coinGridPlaces(), near = serviceGridPlaces();
  const coin = (i: number, place: string | null) => coinPageAt(coins[Math.floor(i / PER_COIN)]!, i % PER_COIN, place);
  const plain = (name: string, bases: readonly string[], v: readonly string[]): PagePart => crossed(name, { count: bases.length }, { count: v.length - 1 }, (r, c) => `${bases[r]}${v[c + 1]}`);
  const placed = (name: string, bases: readonly string[], v: readonly string[]): PagePart =>
    crossed(name, { count: near.length }, { count: bases.length * v.length }, (p, i) => `${bases[Math.floor(i / v.length)]}${v[i % v.length]}/in/${near[p]!.slug}`);
  const parts: PagePart[] = [
    { name: 'coins', count: coins.length * PER_COIN, url: (i) => coin(i, null) },
    { name: 'places', count: hubs.length, url: (i) => `/in/${hubs[i]!.slug}` },
    plain('services', b.services, STAGE_VARIANTS), plain('costs', b.costs, STAGE_VARIANTS), plain('compare', b.compares, USE_VARIANTS),
    placed('services-near', b.services, STAGE_VARIANTS), placed('costs-near', b.costs, STAGE_VARIANTS), placed('compare-near', b.compares, USE_VARIANTS),
    crossed('coins-near', { count: at.length }, { count: coins.length * PER_COIN }, (p, i) => coin(i, at[p]!.slug))
  ];
  return parts.filter((p) => p.count > 0);
}
