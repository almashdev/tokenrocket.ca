# The page grid (REQ-071)

Where: `src/lib/seo-grid/` (dims, grid, places, text), `src/features/seo-pages/view.tsx` and `compare-view.tsx`, routes `/services/<service>/<chain>/[...rest]`, `/cost/<service>/<chain>/[...rest]`, `/compare/[...slug]`, `/in`, `/in/<place>`, sitemaps `/sitemap.xml` (index) and `/sitemaps/<file>`.

Grammar: `<base page>[/stage/<stage>][/for/<use case>][/in/<place>]`. Stages: pre-seed, live, relaunch. Use cases: DeFi, gaming, NFT, memecoin, infrastructure. Places: the kit `world-places` set (countries, regions, cities, neighbourhoods; GeoNames CC BY 4.0, OpenStreetMap ODbL), vendored in `packages/kit/data/world-places`. Comparisons: `/compare/chains/<a>-vs-<b>/<service>`, `/compare/services/<a>-vs-<b>/<chain>`, `/compare/in-house-vs-agency/<service>/<chain>`, `/compare/launchpad-vs-own-launch/<chain>`, each with an optional `/for/<use case>` and `/in/<place>`.

Rules:
- Pages are built when asked for; nothing is stored per page. A wrong order, an unknown stage, use case or place answers 404.
- A variant is indexable only when its base page passes the quality gate (`app.seo_page` score) and its place is in the core: every country with a population, every Canadian neighbourhood with a census population (1,475, kit 0.4.8) and every city of 1,000,000 people or more (`CORE_CITY_POPULATION`, with a position and a population, the kit `hasFacts` test). Every other place is served with `noindex, follow` and linked from nearby places and its hub.
- Comparisons are indexable only when both sides pass the gate.
- Text states how we plan the work for a stage or kind of project. Rules for a place are never stated: the page says the review is coming soon. No price, return, listing or legal claim (`promises` and the copy lint run in the unit test over every combination).
- Sitemaps: `/sitemap.xml` is an index of `pages.xml` (fixed and base pages), `places.xml`, and `tr1-N.xml`, `tr4-N.xml`, `compare-N.xml` at 50,000 addresses each, decoded from the file number from the base pages that pass the gate. A base page that stops passing takes its variants out at once.
- IndexNow: the existing queue submits a base page when it changes. Variants are not pushed one by one (millions; the daily ceiling); crawlers find them through the sitemap files and the links between pages.
- Count (Dec 5, with all 9 chains passing): 1,329,835,860 addressable addresses (108 base pages x 24 variants and 414 comparisons x 6 variants, each in no place or any of 261,984 places); 4,121,190 listed in 83 sitemap files. The real number for a release comes from the audit.
