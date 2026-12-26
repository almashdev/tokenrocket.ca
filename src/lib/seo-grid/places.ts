import { join } from 'node:path';
import { onePerTown, placeNames } from '@almash/kit/src/seo/place-titles.ts';
import { loadWorldPlaces, type WorldPlace } from '@almash/kit/world-places';

// The place dimension of the grid (REQ-071): every country, region, city and neighbourhood of the shared kit world-places
// set (GeoNames CC BY 4.0, OpenStreetMap ODbL), read once, held in memory, found by slug. A page for a place is built when
// asked for; nothing is stored per page. TokenRocket works online with teams anywhere, so a place never needs a "served" flag
// for the service itself; local rules are stated only for the regions we have read (rules.ts); everywhere else they are marked coming soon and never invented.
export type { WorldPlace };
export interface PlaceCtx { slug: string; name: string; /** the name inside a sentence: "the United Kingdom" */ say: string; label: string; kind: WorldPlace['feature']; country: string; iso: string; population: number | null; parent: { slug: string; name: string } | null; /** what a title may call the place, the fullest first */ names: string[] }

/** Cities of at least this many people have service, cost and comparison pages beside the places of the coin grid. */
export const CORE_CITY_POPULATION = 1_000_000;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const dir = () => join(process.cwd(), 'node_modules', '@almash', 'kit', 'data', 'world-places');

interface Index {
  set: ReturnType<typeof loadWorldPlaces>; countryName: Map<string, string>; countryRow: Map<string, WorldPlace>; regionName: Map<string, WorldPlace>; places: WorldPlace[]; twins: Map<string, string>;
  grid: Map<string, WorldPlace[]>; children: Map<string, WorldPlace[]>; cities: Map<string, WorldPlace[]>;
}
let cache: Index | null = null;
const cell = (lat: number, lng: number) => `${Math.floor(lat * 2)},${Math.floor(lng * 2)}`;
function index(): Index {
  if (cache) return cache;
  const set = loadWorldPlaces(dir());
  // the place data names some towns twice: one page each, the second address redirects
  const { places, twins } = onePerTown(set.all()), all = places;
  const countryName = new Map<string, string>(); const countryRow = new Map<string, WorldPlace>(); const regionName = new Map<string, WorldPlace>();
  for (const r of all) { if (r.feature === 'country') { countryName.set(r.country, r.name); countryRow.set(r.country, r); } else if (r.feature === 'region') regionName.set(`${r.country}|${r.admin1}`, r); }
  const grid = new Map<string, WorldPlace[]>(); const children = new Map<string, WorldPlace[]>();
  for (const r of all) {
    if ((r.feature === 'city' || r.feature === 'neighbourhood') && r.lat !== null && r.lng !== null) { const k = cell(r.lat, r.lng); (grid.get(k) ?? grid.set(k, []).get(k)!).push(r); }
    const parent = r.feature === 'country' ? null : r.feature === 'region' ? countryRow.get(r.country)?.slug : regionName.get(`${r.country}|${r.admin1}`)?.slug;
    if (parent) (children.get(parent) ?? children.set(parent, []).get(parent)!).push(r);
  }
  const cities = new Map<string, WorldPlace[]>();
  for (const r of all) if (r.feature === 'city' && r.population) (cities.get(r.country) ?? cities.set(r.country, []).get(r.country)!).push(r);
  for (const l of cities.values()) l.sort((a, b) => b.population! - a.population! || (a.slug < b.slug ? -1 : 1));
  return (cache = { set, countryName, countryRow, regionName, places, twins, grid, children, cities });
}
export const placeBySlug = (slug: string): WorldPlace | null => (SLUG.test(slug) && slug.length <= 120 ? index().set.bySlug(slug) ?? null : null);
/** The slug a town listed twice is served under, or null when this is the served one. */
export const placeTwin = (slug: string): string | null => index().twins.get(slug) ?? null;
const bySize = (a: WorldPlace, b: WorldPlace) => (b.population ?? 0) - (a.population ?? 0) || (a.slug < b.slug ? -1 : 1);
let sized: WorldPlace[] | null = null;
/** Every place that has a page of its own (/in/<place>), the largest first. */
export const servedPlaces = (): WorldPlace[] => (sized ??= [...index().places].sort(bySize));
/** Every row of the world place set, for the removed-place lookup. */
export const worldRows = (): WorldPlace[] => index().set.all();
export const placeCount = (): number => index().set.all().length;
const THE = /^(Bahamas|British Virgin Islands|British Indian Ocean Territory|Cayman Islands|Central African Republic|Cocos Islands|Comoros|Cook Islands|Democratic Republic of the Congo|Dominican Republic|Falkland Islands|Faroe Islands|French Southern Territories|Gambia|Isle of Man|Maldives|Marshall Islands|Netherlands Antilles|Northern Mariana Islands|Palestinian Territory|Philippines|Republic of the Congo|Seychelles|Solomon Islands|Turks and Caicos Islands|U\.S\. Virgin Islands|United Arab Emirates|United Kingdom|United States|United States Minor Outlying Islands|Vatican)$/;
const plainKey = (p: WorldPlace): string => (p.feature === 'country' ? p.name : `${p.name}|${(p.feature === 'region' ? null : index().regionName.get(`${p.country}|${p.admin1}`)?.name) ?? index().countryName.get(p.country) ?? p.country}`);
let twice: Set<string> | null = null;
/** The names with their region that two places share (La Paz of Bolivia and of Honduras; Taipei the city and the region): those also say the country, or that they are the region. */
function repeated(): Set<string> {
  if (twice) return twice;
  const seen = new Set<string>(); twice = new Set();
  for (const p of index().places) { const k = plainKey(p); if (seen.has(k)) twice.add(k); else seen.add(k); }
  return twice;
}
export function placeCtx(p: WorldPlace): PlaceCtx {
  const ix = index(); const tidy = (x: string) => x.trim().replace(/\s+/g, ' '); const country = tidy(ix.countryName.get(p.country) ?? p.country); const regionRow = ix.regionName.get(`${p.country}|${p.admin1}`); const region = regionRow ? { ...regionRow, name: tidy(regionRow.name) } : undefined; const base = tidy(p.name);
  // two places of one name in one region: the slug of the second ends in its GeoNames id, so its position tells them apart
  const name = /-\d{4,}$/.test(p.slug) && !/\d/.test(base) && p.lat !== null && p.lng !== null ? `${base} (${p.lat.toFixed(2)}, ${p.lng.toFixed(2)})` : base;
  const parentRow = p.feature === 'country' ? null : p.feature === 'region' ? ix.countryRow.get(p.country) ?? null : region ?? null;
  const say = p.feature !== 'country' ? name : THE.test(name) ? `the ${name}` : name.replace(/^The /, 'the ');
  const plain = p.feature === 'country' ? say : p.feature === 'region' ? `${name}, ${country}` : region ? `${name}, ${region.name}` : `${name}, ${country}`;
  const label = !repeated().has(plainKey(p)) ? plain : p.feature === 'region' ? `${name} region, ${country}` : region && region.name !== country ? `${plain}, ${country}` : plain;
  const names = [...(inServiceGrid(p) ? titleNames().get(p.slug) ?? [label, name] : [label]), ...(p.feature === 'country' && name.includes(' and ') ? [name.replaceAll(' and ', '-')] : [])];
  return { names, slug: p.slug, name, say, label, kind: p.feature, country, iso: p.country, population: p.population, parent: parentRow ? { slug: parentRow.slug, name: tidy(parentRow.name) } : null };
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
/** The largest cities of a country, by the population the place data gives. */
export function largestCities(iso: string, n = 12): WorldPlace[] {
  return (index().cities.get(iso) ?? []).slice(0, n);
}
export const cityCount = (iso: string): number => (index().cities.get(iso) ?? []).length;
export const countries = (): WorldPlace[] => index().set.byFeature('country').sort((a, b) => (a.name < b.name ? -1 : 1));

/** REQ-084 (owner Dec 6 08:14: "I think 1 billion pages is too little. Let's keep it at 5 billion pages"): the coin grid serves every country,
 *  the Canadian provinces, every Canadian city and the Canadian neighbourhoods with a census population, largest first, 3,250 places in all.
 *  10,628 coins x 141 pages x 3,251 = 4.9 billion. Every other place redirects to the nearest served one (retired.ts). */
export const COIN_GRID_PLACES = 3250;
let gridSet: Set<string> | null = null;
function gridSlugs(): Set<string> {
  if (gridSet) return gridSet;
  const all = index().places;
  const top = all.filter((r) => r.feature === 'country' || (r.feature === 'region' && r.country === 'CA'));
  const cities = all.filter((r) => r.country === 'CA' && r.feature === 'city').sort(bySize);
  const hoods = all.filter((r) => r.country === 'CA' && r.feature === 'neighbourhood' && r.population !== null).sort(bySize);
  return (gridSet = new Set([...top, ...cities, ...hoods].slice(0, COIN_GRID_PLACES).map((r) => r.slug)));
}
export const inCoinGrid = (r: WorldPlace): boolean => gridSlugs().has(r.slug);
/** The service, cost and comparison pages in a place: the coin grid's places and every city of CORE_CITY_POPULATION or more, with the
 *  Canadian neighbourhoods that have a census population. Serving all 265,000 places there added 1.3 billion addresses once nine chains
 *  are on, 6.2 billion with the coins: over the 5 billion cap (REQ-024). Any other place redirects (retired.ts). */
export const inServiceGrid = (r: WorldPlace): boolean => inCoinGrid(r) || (!placeTwin(r.slug) && r.lat !== null && r.lng !== null && r.population !== null
  && ((r.feature === 'city' && r.population >= CORE_CITY_POPULATION) || (r.feature === 'neighbourhood' && r.country === 'CA')));
let coinPlaces: WorldPlace[] | null = null, servicePlaces: WorldPlace[] | null = null;
/** The places of the coin pages and of the service pages, the largest first. */
export const coinGridPlaces = (): WorldPlace[] => (coinPlaces ??= servedPlaces().filter(inCoinGrid));
export const serviceGridPlaces = (): WorldPlace[] => (servicePlaces ??= servedPlaces().filter(inServiceGrid));
let names: Map<string, string[]> | null = null;
const titleNames = (): Map<string, string[]> => (names ??= placeNames([...serviceGridPlaces(), ...index().places.filter((r) => r.feature === 'region' && !inServiceGrid(r))]));
