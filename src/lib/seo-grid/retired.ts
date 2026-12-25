import { retiredPlaces } from '@almash/kit/src/seo/removed-pages.ts';
import { inCoinGrid, inServiceGrid, worldRows } from './places.ts';

// REQ-024 + the removed-page rule (kit removed-pages, platform REQ-101): the coin grid serves every country, the Canadian provinces,
// every Canadian city and the Canadian neighbourhoods with a census population (3,250 places, inCoinGrid). Any other place in a coin
// address (/crypto/<coin>/.../in/<place>) answers one permanent redirect to its nearest served place; the service, cost and
// comparison pages do the same for the places outside inServiceGrid. The place hubs (/in/<place>) still serve every place, noindex.
let retired: ((slug: string) => string | null) | null = null;
export const retiredSlug = (slug: string): string | null => (retired ??= retiredPlaces(worldRows(), (p) => inCoinGrid(p), 'canada'))(slug);
let service: ((slug: string) => string | null) | null = null;
export const retiredServiceSlug = (slug: string): string | null => (service ??= retiredPlaces(worldRows(), (p) => inServiceGrid(p), 'canada'))(slug);
