import { join } from 'node:path';
import { loadWorldPlaces, type WorldPlace } from '@almash/kit/world-places';

// The place dimension of the grid (REQ-071): every country, region, city and neighbourhood of the shared kit world-places
// set (GeoNames CC BY 4.0, OpenStreetMap ODbL), read once, held in memory, found by slug. A page for a place is built when
// asked for; nothing is stored per page. TokenRocket works online with teams anywhere, so a place never needs a "served" flag
// for the service itself; what is not yet reviewed (local rules) is marked coming soon on the page and never invented.
export type { WorldPlace };
export interface PlaceCtx { slug: string; name: string; label: string; kind: WorldPlace['feature']; country: string; population: number | null; parent: { slug: string; name: string } | null }

/** Cities of at least this many people are in the indexed core with every country. Every other place is served noindex, follow. */
export const CORE_CITY_POPULATION = 1_000_000;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const dir = () => join(process.cwd(), 'node_modules', '@almash', 'kit', 'data', 'world-places');

interface Index {
  set: ReturnType<typeof loadWorldPlaces>; countryName: Map<string, string>; countryRow: Map<string, WorldPlace>; regionName: Map<string, WorldPlace>; core: WorldPlace[]; coreSet: Set<string>;
  grid: Map<string, WorldPlace[]>; children: Map<string, WorldPlace[]>;
}
let cache: Index | null = null;
const cell = (lat: number, lng: number) => `${Math.floor(lat * 2)},${Math.floor(lng * 2)}`;
function index(): Index {
  if (cache) return cache;
  const set = loadWorldPlaces(dir());
  const all = set.all();
  const countryName = new Map<string, string>(); const countryRow = new Map<string, WorldPlace>(); const regionName = new Map<string, WorldPlace>();
  for (const r of all) { if (r.feature === 'country') { countryName.set(r.country, r.name); countryRow.set(r.country, r); } else if (r.feature === 'region') regionName.set(`${r.country}|${r.admin1}`, r); }
  const grid = new Map<string, WorldPlace[]>(); const children = new Map<string, WorldPlace[]>();
  for (const r of all) {
    if ((r.feature === 'city' || r.feature === 'neighbourhood') && r.lat !== null && r.lng !== null) { const k = cell(r.lat, r.lng); (grid.get(k) ?? grid.set(k, []).get(k)!).push(r); }
    const parent = r.feature === 'country' ? null : r.feature === 'region' ? countryRow.get(r.country)?.slug : regionName.get(`${r.country}|${r.admin1}`)?.slug;
    if (parent) (children.get(parent) ?? children.set(parent, []).get(parent)!).push(r);
  }
  const core = all.filter((r) => isCoreRow(r)).sort((a, b) => (a.slug < b.slug ? -1 : 1));
  return (cache = { set, countryName, countryRow, regionName, core, coreSet: new Set(core.map((r) => r.slug)), grid, children });
}
/** The long-tail gate: a country with a population, a city with a position and a population of CORE_CITY_POPULATION or more, or a
 *  neighbourhood with a position and a census population (kit 0.4.8: 1,475 Canadian ones). Every other place is noindex, follow. */
export function isCoreRow(r: WorldPlace): boolean {
  if (r.feature === 'country') return r.population !== null;
  if (r.feature === 'neighbourhood') return r.country === 'CA' && r.lat !== null && r.lng !== null && r.population !== null;
  return r.feature === 'city' && r.lat !== null && r.lng !== null && r.population !== null && r.population >= CORE_CITY_POPULATION;
}
export const placeBySlug = (slug: string): WorldPlace | null => (SLUG.test(slug) && slug.length <= 120 ? index().set.bySlug(slug) ?? null : null);
export const isCore = (slug: string): boolean => index().coreSet.has(slug);
export const corePlaces = (): WorldPlace[] => index().core;
/** Every row of the world place set, for the removed-place lookup. */
export const worldRows = (): WorldPlace[] => index().set.all();
export const placeCount = (): number => index().set.all().length;
export function placeCtx(p: WorldPlace): PlaceCtx {
  const ix = index(); const tidy = (x: string) => x.trim().replace(/\s+/g, ' '); const country = tidy(ix.countryName.get(p.country) ?? p.country); const regionRow = ix.regionName.get(`${p.country}|${p.admin1}`); const region = regionRow ? { ...regionRow, name: tidy(regionRow.name) } : undefined; const base = tidy(p.name);
  // two places of one name in one region: the slug of the second ends in its GeoNames id, so its position tells them apart
  const name = /-\d{5,}$/.test(p.slug) && p.lat !== null && p.lng !== null ? `${base} (${p.lat.toFixed(2)}, ${p.lng.toFixed(2)})` : base;
  const parentRow = p.feature === 'country' ? null : p.feature === 'region' ? ix.countryRow.get(p.country) ?? null : region ?? null;
  const label = p.feature === 'country' ? name : p.feature === 'region' ? `${name}, ${country}` : region ? `${name}, ${region.name}` : `${name}, ${country}`;
  return { slug: p.slug, name, label, kind: p.feature, country, population: p.population, parent: parentRow ? { slug: parentRow.slug, name: tidy(parentRow.name) } : null };
}
export function nearby(p: WorldPlace, n = 6): WorldPlace[] {
  if (p.lat === null || p.lng === null) return [];
  const g = index().grid; const cy = Math.floor(p.lat * 2), cx = Math.floor(p.lng * 2); const found: Array<[number, WorldPlace]> = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const q of g.get(`${cy + dy},${cx + dx}`) ?? []) if (q !== p && q.population !== null) found.push([(q.lat! - p.lat) ** 2 + ((q.lng! - p.lng) * Math.cos((p.lat * Math.PI) / 180)) ** 2, q]);
  return found.sort((a, b) => a[0] - b[0] || (a[1].slug < b[1].slug ? -1 : 1)).slice(0, n).map(([, q]) => q);
}
export function childrenOf(p: WorldPlace, n = 24): WorldPlace[] {
  return [...(index().children.get(p.slug) ?? [])].sort((a, b) => (b.population ?? 0) - (a.population ?? 0) || (a.slug < b.slug ? -1 : 1)).slice(0, n);
}
export const countries = (): WorldPlace[] => index().set.byFeature('country').sort((a, b) => (a.name < b.name ? -1 : 1));

/** REQ-084 (Abbas Dec 6 08:14: "I think 1 billion pages is too little. Let's keep it at 5 billion pages"): the coin grid serves every country,
 *  the Canadian provinces, every Canadian city and the Canadian neighbourhoods with a census population, largest first, 3,250 places in all.
 *  10,628 coins x 141 pages x 3,251 = 4.9 billion. Every other place answers not found. */
export const COIN_GRID_PLACES = 3250;
let gridSet: Set<string> | null = null;
function gridSlugs(): Set<string> {
  if (gridSet) return gridSet;
  const all = index().set.all();
  const bySize = (a: WorldPlace, b: WorldPlace) => (b.population ?? 0) - (a.population ?? 0) || (a.slug < b.slug ? -1 : 1);
  const top = all.filter((r) => r.feature === 'country' || (r.feature === 'region' && r.country === 'CA'));
  const cities = all.filter((r) => r.country === 'CA' && r.feature === 'city').sort(bySize);
  const hoods = all.filter((r) => r.country === 'CA' && r.feature === 'neighbourhood' && r.population !== null).sort(bySize);
  return (gridSet = new Set([...top, ...cities, ...hoods].slice(0, COIN_GRID_PLACES).map((r) => r.slug)));
}
export const inCoinGrid = (r: WorldPlace): boolean => gridSlugs().has(r.slug);
export const coinGridPlaceCount = (): number => gridSlugs().size;
