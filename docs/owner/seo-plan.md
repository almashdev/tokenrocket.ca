---
name: SEO plan for TokenRocket
description: Full SEO plan for Web3 launch and growth services, worldwide: keywords, page types, schema, links, calendar, backlinks, tracking
---
# TokenRocket SEO plan (Dec 5, 2026)

Owner ask (the owner, Dec 5): every Almash build needs an extremely thorough SEO plan like CarmaCars. This is TokenRocket (tokenrocket.ca), Web3 launch and growth services, worldwide. Almash REQ-070 and REQ-071.
Method: copy the CarmaCars system (docs: /mnt/project-files/seo/almash-brand-gap-matrix.md), real data only, no invented facts, no invented search volumes. Volumes come from Search Console after Connect; until then the order below uses page-type reach, not guesses.

## 1. Goal and measure
- Goal: every indexable page type below live, indexed and linked, then growth by query data.
- Measures (daily, from the Search Console sync on /admin/seo or /staff/seo): indexed pages vs sitemap pages, impressions, clicks, average position, coverage issues, pages with zero impressions after 28 days.
- Weekly: rewrite candidates (impressions over 100, position 8 to 20) get a text and title rewrite.

## 2. Page families (true state, Dec 24, 2026)
| Family | Address | State |
|---|---|---|
| Services | /services/<service> | 6, indexed |
| Service on a chain, cost | /services/<service>/<chain>, /cost/<service>/<chain> | built; indexed only with fresh chain figures and our price. An Admin switches a chain on in Admin > Search pages |
| Comparisons | /compare/... | built; indexed when both sides pass |
| Coins | /crypto, /crypto/<coin>/<reason>/<feature>, /crypto-list/<letter> | live; 10,628 coins, 10,104 of them indexed |
| Places | /in, /in/<place> | live; 2,286 indexed, the rest noindex |
| Playbooks | /playbooks, /playbooks/<guide> | 13 guides with sources and dates (REQ-033) |
| Notes | /notes, /notes/<note> | 5 written by hand; a model adds one every 3 days when a key is set |
Exact counts, gates and measurements: docs/seo/grid.md. The kit SEO audit runs in the smoke test family and by hand with `almash-seo-audit`.
The guides are at /playbooks because /guide is the client guide (one letter apart) and "learn" is the staff academy.

## 3. Keyword map (by intent, patterns only)
- [service] for [chain] project
- how much does [service] cost on [chain]
- token launch services
- web3 marketing agency
Rules: one primary query per page, unique title (20 to 60 characters) and description (70 to 160), one h1, positive plain wording, copy-lint clean.

## 4. Structured data
Organization and WebSite on every page; Breadcrumb on every inner page; FAQPage where a page has a real FAQ; the page type (Service, Product with Offer only with a current price, Article, LocalBusiness only where the business is local). Review and rating markup only from real, traceable reviews.

## 5. Internal links
- Related links (kit relatedLinks): each place page links to its place hub, 4 nearby places and its sibling terms; each hub links to its pages and back; guides link to the pages they explain.
- Footer hub bands for each family, like CarmaCars. Every page within 3 clicks of home; orphan audit in CI.

## 6. Content (depth, guides, comparisons)
- Depth sections from real data per page (logistics, nearby places, requirements, costs, FAQ), written by the server's own model from facts only, then reviewed.
- Guides and comparison pages only where the topic fits; no claims without a source.
- Languages: No French: worldwide English-language crypto audience.

## 7. Content calendar
- Week 1: Search Console sync connected, sitemap submitted, IndexNow on; place facts filled; audit baseline recorded.
- Week 2: related links and footer bands live; depth sections for the top page family.
- Week 3: guides and comparison pages (done: 13 playbooks); review page if real reviews exist.
- Week 4 and after: 5 new pages a week from query data; rewrite candidates every Monday; monthly orphan and coverage audit.

## 8. Backlinks
- Own network first: link from each Almash brand where it fits the reader (never from CarmaCars material to other businesses).
- Real profiles: Google Business Profile where the business is local, industry directories, partner and supplier pages, press releases for real launches.
- No bought links. Track in a backlink tracker like /mnt/project-files/seo/backlink-tracker.md.

## 9. Technical
Sitemaps by family with honest lastmod, 50,000 URL split, IndexNow on change, robots closes portals and /api, llms.txt served, missing URL answers 404, Core Web Vitals budget LCP under 2.5 s, Lighthouse in CI.

## 10. Owner and launch steps
Switch chains on and enter a price for each service (Admin > Search pages, Admin > Prices): until then no service on chain, cost or comparison page is indexed. Set the AI key if a model is to write notes.
Search Console connect (Admin presses Connect after the Google client is on the server), site verified in Search Console, domain live on the Almash server (deploy by the port thread).

## 11. Full grid (the owner, Dec 5: billions of pages, every neighbourhood; REQ-071)

Place dimension, shared: every Canadian neighbourhood and city from real sources (GeoNames, OpenStreetMap place=neighbourhood and suburb, census areas), every state and province in the world, marked coming soon (no invented service claims, no facts we do not have) where the brand does not serve it.
Delivery, like CarmaCars: pages render on demand from data, the sitemap is an index of files by family (50,000 URLs each), IndexNow on change, and the long-tail gate keeps only pages with real facts indexable. Count = product of the dimensions below; the page-count query and the audit write the real number into docs/knowledge-base.md.

- Worldwide online business, so the place dimension is the country and state (marked coming soon where a regulation page is not yet reviewed), not neighbourhoods.
- Grid: service (launch, listing, liquidity, marketing, community, audit) x chain (every chain in Admin > Chains) x project stage (pre-seed, live, relaunch) x use case (DeFi, gaming, NFT, memecoin, infrastructure) x jurisdiction (every country and region).
- Comparisons: chain vs chain for a launch, service vs service, in-house vs agency, launchpad vs own launch.

Status (Dec 5, REQ-071): built. Service x chain pages take a project stage, a use case and any place of the world set; comparisons and place hubs exist; sitemaps are an index by family. See docs/seo/grid.md. Jurisdiction facts exist for the UK, the EU, Canada and the US, from the official pages; other places say coming soon.
