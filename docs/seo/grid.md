# The page grid (REQ-071)

Where: `src/lib/seo-grid/` (dims, grid, places, text), `src/features/seo-pages/view.tsx` and `compare-view.tsx`, routes `/services/<service>/<chain>/[...rest]`, `/cost/<service>/<chain>/[...rest]`, `/compare/[...slug]`, `/in`, `/in/<place>`, sitemaps `/sitemap.xml` (index) and `/sitemaps/<file>`.

Grammar: `<base page>[/stage/<stage>][/for/<use case>][/in/<place>]`. Stages: pre-seed, live, relaunch. Use cases: DeFi, gaming, NFT, memecoin, infrastructure. Places: the kit `world-places` set (countries, regions, cities, neighbourhoods; GeoNames CC BY 4.0, OpenStreetMap ODbL), vendored in `packages/kit/data/world-places`. Comparisons: `/compare/chains/<a>-vs-<b>/<service>`, `/compare/services/<a>-vs-<b>/<chain>`, `/compare/in-house-vs-agency/<service>/<chain>`, `/compare/launchpad-vs-own-launch/<chain>`, each with an optional `/for/<use case>` and `/in/<place>`.

Rules:
- Pages are built when asked for; nothing is stored per page. A wrong order, an unknown stage, use case or place answers 404.
- Every page that answers is offered to search: it says index, names itself as canonical and stands in one sitemap file (0114, platform REQ-134; owner, Dec 26: "offering every single page"). A figure or price we do not hold is left out, and Admin > Search pages lists it. A chain that is switched off has no page (404).
- Service, cost and comparison pages in a place exist for 4,424 places: the 3,250 coin grid places, every city of 1,000,000 people or more (`CORE_CITY_POPULATION`) and the Canadian neighbourhoods with a census population (`inServiceGrid`). An address in any other place answers one 308 to the nearest served place (`src/lib/seo-grid/retired.ts`). Place hubs `/in/<place>` answer for all 265,125 places.
- A town the place data names twice (488) and a coin the coin list names twice (13) is one page; the other address answers a 308.
- Titles are 20 to 60 characters and say every choice of the address (kit `seo/place-titles`): `grid.test.ts` and `crypto.test.ts` check that they differ.
- Text states how we plan the work for a stage or kind of project. Rules for a place are stated only for the United Kingdom, the EU countries, Canada and the United States, from the official pages in `src/lib/seo-grid/rules.ts`, each with its publisher and the day we read it, and never as legal advice; anywhere else the page says the review is coming soon. No price, return, listing or legal claim (`promises` and the copy lint run in the unit test over every combination).
- Sitemaps (`src/lib/seo-grid/parts.ts`, kit `seo/page-files`): `/sitemap.xml` names `pages.xml` (fixed and base pages), `notes.xml` and then the counted files, strongest first: `coins`, `places`, `services`, `costs`, `compare`, then each of them `-near` a place, the largest place first. A file is worked out from its number, 50,000 addresses each, and only pages that answer are counted. `/sitemaps/index-2.xml` follows, and robots.txt names every index. At most two files are made at once; a third asker gets 503 with Retry-After. When the database is slow the last good list of chains stays.
- IndexNow: the existing queue submits a base page when it changes. Variants are not pushed one by one (millions; the daily ceiling); crawlers find them through the sitemap files and the links between pages.
- Count (Jan 2, computed by the code with all 9 chains on): 4,889,921,541 pages in 97,803 files: coins in a place 4,865,698,500, service, cost and comparison pages 22,460,778, coins with no place 1,497,138, place hubs 265,125. Under the 5 billion cap (REQ-024); `retired.test.ts` fails if it passes. Production has no service on chain page until an Admin switches a chain on.
- Speed on the same stack: 200 random addresses from the sitemaps, half answered within 18 ms, 95 in 100 within 33 ms, slowest 50 ms; slowest sitemap file 1.1 s.

## Coin grid (REQ-023, platform REQ-080)

Grammar: `/crypto/<coin>[/<reason>[/<feature>]][/in/<place>]`. Code: `src/lib/seo-grid/crypto.ts` (reasons, features, grammar, titles, text), `src/features/seo-pages/crypto-view.tsx`, routes `/crypto`, `/crypto/[coin]/[[...rest]]`, `/crypto-list/[letter]`. Coins: kit `@almash/kit/crypto-coins` (CoinGecko ids from open token lists, no price or rank) and `coins-added.ts` (Arbitrum, Pepe, LayerZero, until the kit list holds them). 28 reasons (each maps to one of the six services), 4 features (written proposal, client account, pay in crypto, no promises).
A coin is served if its name is clean (no promise wording). Every coin page is offered to search, with no place and in each of the 3,250 coin grid places: 10,618 coins x 141 pages x 3,251.
Not built yet: market and chain data blocks (CoinGecko, DefiLlama). The container cannot reach those APIs, so ingestion runs on the server, and a block with no data stays hidden.

## What a page says about its own subject (Dec 24)

- Coin pages: the coin's networks, other tokens with the same symbol, tokens with a similar name, and what to check first ("Telling X apart"). Each reason has its own need and measure.
- Place hubs: the largest cities and their share of the country (GeoNames), census figures for Canadian places, the official pages we read.
- Chain comparisons: the two sets of figures compared (fee, block time, value locked), shared and separate wallets, the token standard. Service comparisons: what each includes.
- `/crypto` has a search box; `/crypto-list/<letter>` and `/in` have a filter and folded groups.
- Search titles stay within 60 characters with the brand; the kit audit checks it.

Likeness of sibling pages, `node --experimental-strip-types --no-warnings scripts/seo-similarity.ts <address>`, mean share of five-word runs two siblings have in common (fewest words on a page):

| Family | Before | After |
|---|---|---|
| coin | 31% (313) | 25% (402) |
| coin x reason, one reason | 34% (321) | 28% (475) |
| coin x reason, one coin | 36% (318) | 41% (456) |
| coin x feature, one coin | 46% (422) | 47% (439) |
| coin in a place | 49% (463) | 49% (613) |
| place | 28% (92) | 16% (142) |
| service | 8% (312) | 7% (380) |
| service x chain | 23% (726) | 23% (727) |
| stage | not measured | 38% (639) |
| use case | 78% (877) | 40% (623) |
| service in a place | 82% (874) | 41% (638) |
| cost | 23% (801) | 23% (802) |
| compare chains | 56% (266) | 36% (402) |
| letter list | 0% (93) | 1% (217) |
| playbook | not measured | 5% (1213) |

