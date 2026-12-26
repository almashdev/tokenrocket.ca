import { retiredPlaces } from '@almash/kit/src/seo/removed-pages.ts';
import { coinBySlug, coinTwin, cryptoPath, parseCrypto } from './crypto.ts';
import { inCoinGrid, inServiceGrid, placeTwin, worldRows } from './places.ts';

// REQ-024 + the removed-page rule (kit removed-pages, platform REQ-101): the coin grid serves every country, the Canadian provinces,
// every Canadian city and the Canadian neighbourhoods with a census population (3,250 places, inCoinGrid). Any other place in a coin
// address (/crypto/<coin>/.../in/<place>) answers one permanent redirect to its nearest served place; the service, cost and
// comparison pages do the same for the places outside inServiceGrid. A town the place data names twice goes to the entry that is served.
// The place hubs (/in/<place>) serve every place.
const moves = (served: Parameters<typeof retiredPlaces>[1]) => {
  let near: ((slug: string) => string | null) | null = null;
  return (slug: string): string | null => { const one = placeTwin(slug) ?? slug; return (near ??= retiredPlaces(worldRows(), served, 'canada'))(one) ?? (one === slug ? null : one); };
};
export const retiredSlug = moves(inCoinGrid);
export const retiredServiceSlug = moves(inServiceGrid);
/** Where a coin address that is not served goes: the entry of a coin the list names twice, and the nearest served place. */
export function coinMoved(slug: string, rest: readonly string[]): string | null {
  const m = parseCrypto(rest), coin = coinTwin(slug) ?? slug; if (!m || !coinBySlug(coin)) return null;
  const place = m.place && (retiredSlug(m.place) ?? m.place);
  return coin === slug && place === m.place ? null : cryptoPath(coin, { ...m, place });
}
