# The page grid (REQ-071)

Where: `src/lib/seo-grid/` (dims, grid, places, text), `src/features/seo-pages/view.tsx` and `compare-view.tsx`, routes `/services/<service>/<chain>/[...rest]`, `/cost/<service>/<chain>/[...rest]`, `/compare/[...slug]`, `/in`, `/in/<place>`, sitemaps `/sitemap.xml` (index) and `/sitemaps/<file>`.

Grammar: `<base page>[/stage/<stage>][/for/<use case>][/in/<place>]`. Stages: pre-seed, live, relaunch. Use cases: DeFi, gaming, NFT, memecoin, infrastructure. Places: the kit `world-places` set (countries, regions, cities, neighbourhoods; GeoNames CC BY 4.0, OpenStreetMap ODbL), vendored in `packages/kit/data/world-places`. Comparisons: `/compare/chains/<a>-vs-<b>/<service>`, `/compare/services/<a>-vs-<b>/<chain>`, `/compare/in-house-vs-agency/<service>/<chain>`, `/compare/launchpad-vs-own-launch/<chain>`, each with an optional `/for/<use case>` and `/in/<place>`.

Rules:
- Pages are built when asked for; nothing is stored per page. A wrong order, an unknown stage, use case or place answers 404.
- A variant is indexable only when its base page passes the quality gate (`app.seo_page` score) and its place is in the core: every country with a population, every Canadian neighbourhood with a census population (1,475, kit 0.4.8) and every city of 1,000,000 people or more (`CORE_CITY_POPULATION`, with a position and a population, the kit `hasFacts` test).
- Service, cost and comparison pages in a place exist for 4,427 places: the 3,250 coin grid places and the core (`inServiceGrid`). An address in any other place answers one 308 to the nearest served place (`src/lib/seo-grid/retired.ts`). Place hubs `/in/<place>` still answer for all 265,613 places, `noindex, follow` outside the core.
- Comparisons are indexable only when both sides pass the gate.
- Text states how we plan the work for a stage or kind of project. Rules for a place are stated only for the United Kingdom, the EU countries, Canada and the United States, from the official pages in `src/lib/seo-grid/rules.ts`, each with its publisher and the day we read it, and never as legal advice; anywhere else the page says the review is coming soon. No price, return, listing or legal claim (`promises` and the copy lint run in the unit test over every combination).
- Sitemaps: `/sitemap.xml` is an index of `pages.xml` (fixed and base pages), `places.xml`, and `tr1-N.xml`, `tr4-N.xml`, `compare-N.xml` at 50,000 addresses each, decoded from the file number from the base pages that pass the gate. A base page that stops passing takes its variants out at once.
- IndexNow: the existing queue submits a base page when it changes. Variants are not pushed one by one (millions; the daily ceiling); crawlers find them through the sitemap files and the links between pages.
- Count (Dec 24, computed by the code, all 9 chains passing): 22,476,528 service, cost and comparison addresses (108 base pages x 24 variants and 414 comparisons x 6 variants, each in no place or one of 4,427 places). With the coin grid (4,871,779,548) and the place hubs (265,613) the whole site is 4,894,521,689, under the 5 billion cap (REQ-024); `retired.test.ts` fails if it passes 5 billion. Before Dec 24 the service pages took every place, which made 6.2 billion with nine chains.
- Sitemaps measured on a test stack with 3 chains (Solana, Base, Ethereum) and prices for every service: 96 files, 4,555,632 addresses: pages 180, places 2,286, notes 7 (6 notes), service and cost 1,975,932 in 40 files, comparisons 1,152,564 in 24 files, coins 1,424,664 in 29 files. Production lists no service on chain page until an Admin switches a chain on and enters prices.
- Speed on the same stack: 200 random addresses from the sitemaps, half answered within 18 ms, 95 in 100 within 33 ms, slowest 50 ms; slowest sitemap file 1.1 s.

## Coin grid (REQ-023, platform REQ-080)

Grammar: `/crypto/<coin>[/<reason>[/<feature>]][/in/<place>]`. Code: `src/lib/seo-grid/crypto.ts` (reasons, features, grammar, titles, text), `src/features/seo-pages/crypto-view.tsx`, routes `/crypto`, `/crypto/[coin]/[[...rest]]`, `/crypto-list/[letter]`. Coins: kit `@almash/kit/crypto-coins` (CoinGecko ids from open token lists, no price or rank). 28 reasons (each maps to one of the six services), 4 features (written proposal, client account, pay in crypto, no promises).
Gates: a coin is served if its name is clean (no promise wording); it is indexable when the list names a network for it (or it is a major native coin) and no other coin has the same name and symbol. A place is indexable only in the core set, like the other grids. Everything else is served `noindex, follow`.
Sitemaps: `crypto-N.xml`, 50,000 addresses a file, the pages with no place only (about 1.4 million). Addressable count: coins x 141 x (1 + places), 4,871,779,548 (10,628 coins, 3,250 places: every country, the Canadian provinces and cities, and the neighbourhoods with a census count) (measured by `cryptoAddressable` in the unit test, kit pageCounts shape).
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

