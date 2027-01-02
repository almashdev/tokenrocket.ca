import { childrenOf, cityCount, inCoinGrid, inServiceGrid, largestCities, nearby, placeCtx, type PlaceCtx, type WorldPlace } from './places.ts';
import { placeCensus } from './census.ts';
import { placeRules, regionSources, type PlaceRules } from './rules.ts';
import { coinBySlug } from './crypto.ts';
import { list as sentence } from '../../features/seo-pages/format.ts';

// What a place hub (/in/<place>) says, built once for the website and the app.
export interface HubLink { href: string; label: string }
export interface PlaceHub { p: PlaceCtx; intro: string; stats: Array<[string, string]>; census: string | null; where: string | null; rules: PlaceRules; sources: HubLink[]; services: HubLink[]; coins: HubLink[]; cities: HubLink[]; kids: HubLink[]; near: HubLink[]; neighbourhood: boolean }
const COINS = ['bitcoin', 'ethereum', 'solana', 'uniswap', 'dogecoin', 'polkadot'];
export function placeHub(row: WorldPlace, services: Array<{ slug: string; title: string }>, passing: string[], chainName: (slug: string) => string): PlaceHub {
  const p = placeCtx(row), key = `/in/${row.slug}`, c = placeCensus(row.slug, p.say, key), title = new Map(services.map((s) => [s.slug, s.title]));
  const onChain = passing.map((x) => /^\/services\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(x)).filter((m): m is RegExpExecArray => !!m && title.has(m[1]!));
  const hubs = (rows: WorldPlace[]): HubLink[] => rows.map((q) => ({ href: `/in/${q.slug}`, label: q.name }));
  const big = row.feature === 'country' ? largestCities(row.country) : [], total = cityCount(row.country), n = (x: number) => x.toLocaleString('en-CA');
  // a city state lists its own districts as cities, so the shares would add up past the whole
  const top3 = big.slice(0, 3).reduce((a, q) => a + q.population!, 0), cityState = !!p.population && top3 > 0.9 * p.population;
  const where = big.length > 1 && !cityState ? `Our place data names ${n(total)} cities and towns in ${p.say}. The largest ${big.length >= 3 ? 'three are' : 'are'} ${sentence(big.slice(0, 3).map((q) => `${q.name} (${n(q.population!)})`))}.${big.length > 3 && p.population ? ` Together those three hold about ${Math.max(1, Math.round((100 * top3) / p.population))}% of the country, which says whether one local event reaches most of a community or only a part.` : ''}` : null;
  const kids = childrenOf(row, 30), near = nearby(row, 8);
  return { p, neighbourhood: row.feature === 'neighbourhood', census: c?.paragraph ?? null, where, cities: big.map((q) => ({ href: `/in/${q.slug}`, label: q.name })), rules: placeRules(p.iso, p.say, key), sources: regionSources(p.iso),
    intro: `TokenRocket works online, so a project team in ${p.label} works with us like a team anywhere: our questions by email, a written plan and reports in your client account.`,
    stats: [...(p.population ? [['Population (GeoNames)', p.population.toLocaleString('en-CA')] as [string, string]] : []), ...(c?.stats ?? [])],
    // every service first (REQ-012), then the pages of the chains that are on
    services: [...services.map((s) => ({ href: `/services/${s.slug}`, label: s.title })), ...onChain.slice(0, 60).map((m) => ({ href: inServiceGrid(row) ? `${m[0]}/in/${row.slug}` : m[0], label: `${title.get(m[1]!)} on ${chainName(m[2]!)}` }))],
    coins: inCoinGrid(row) ? COINS.filter((x) => coinBySlug(x)).map((x) => ({ href: `/crypto/${x}/in/${row.slug}`, label: `${coinBySlug(x)!.name} teams in ${p.say}` })) : [],
    kids: hubs(kids), near: hubs(near) };
}
const CHAIN_LABELS: Record<string, string> = { 'bnb-chain': 'BNB Chain', ton: 'TON' };
/** A chain's name from its slug, as the database spells it (app.seo_chain). */
export const chainLabel = (slug: string): string => CHAIN_LABELS[slug] ?? slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
/** The countries folded by first letter, for the filter on /in. */
export function byLetter(rows: Array<{ slug: string; name: string }>): Array<{ name: string; items: Array<[string, string]> }> {
  const m = new Map<string, Array<[string, string]>>();
  for (const r of rows) { const k = r.name.normalize('NFKD').charAt(0).toUpperCase(); (m.get(k) ?? m.set(k, []).get(k)!).push([`/in/${r.slug}`, r.name]); }
  return [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([name, items]) => ({ name, items }));
}
export const PLACES_LEAD = 'TokenRocket works online with project teams anywhere. Choose a country for its figures, its cities and the services we plan there. For the United Kingdom, the European Union, Canada and the United States the page also says what the official pages we read say about crypto marketing; reviews of other places are coming soon.';
