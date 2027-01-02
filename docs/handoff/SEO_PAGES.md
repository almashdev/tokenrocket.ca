# TokenRocket search pages

The families as they are built (Jan 2, 2027). Rules and grammar: `docs/seo/grid.md`. Every page that answers is offered to search (platform REQ-134, REQ-155). The first plan for this file (25 services, 60 chains, a quality gate) is history: git keeps it (commit bee2d63 and before), with the cache and CarmaCars file notes BUILD_PLAN.md points to.

Token launch and growth services for project teams anywhere. Not a local business: no LocalBusiness markup and no city service claims. A place says only what its sources say.

## 1. Multipliers

| Multiplier | Count | Source |
|---|---|---|
| Services | 6 | `app.service` |
| Chains | 9, each off until an Admin switches it on in Search pages | `app.seo_chain` |
| Project stages | 3: pre-seed, live, relaunch | `src/lib/seo-grid/dims.ts` |
| Kinds of project | 5: DeFi, gaming, NFT, memecoin, infrastructure | `dims.ts` |
| Coins | 10,615 | kit `crypto-coins` |
| Reasons a team comes to us | 28, each tied to one service | `src/lib/seo-grid/crypto.ts` |
| What the work includes | 4 | `crypto.ts` |
| Places with a hub | 265,125 | kit `world-places` |
| Places a coin page takes | 3,250 | `coinGridPlaces` |
| Places a service, cost or comparison page takes | 4,424 | `serviceGridPlaces` |
| Playbooks | 14 | `src/features/playbooks` |
| Free tools | 3 | `src/features/tools` |

## 2. Families and counts

| Family | Address | Pages, chains off (today) | Pages, all 9 chains on |
|---|---|---|---|
| Services | `/services`, `/services/<service>` | 7 | 7 |
| Service on a chain (with stage, use) | `/services/<service>/<chain>[/stage/..][/for/..]` | 0 | 1,296 |
| Cost (price pages) | `/cost/<service>/<chain>[...]` | 0 | 1,296 |
| Comparisons | `/compare/<kind>/...[/for/..]` | 0 | 2,484 |
| The same three in a place | `.../in/<place>` | 0 | 22,456,224 |
| Comparison hub | `/compare` | 1 | 1 |
| Coins (item pages) | `/crypto/<coin>[/<reason>[/<feature>]]` | 1,496,715 | 1,496,715 |
| Coins in a place | `.../in/<place>` | 4,864,323,750 | 4,864,323,750 |
| Coin hubs | `/crypto`, `/crypto-list/<letter>` | 28 | 28 |
| Place hubs | `/in`, `/in/<place>` | 265,126 | 265,126 |
| Playbooks (guide pages) | `/playbooks`, `/playbooks/<guide>` | 15 | 15 |
| Notes | `/notes`, `/notes/<note>` | as published | as published |
| Tools | `/tools`, `/tools/<tool>` | 4 | 4 |
| Answers | `/faq`, `/how-we-work` | 2 | 2 |
| Company | home, contact, about, careers, client guide, cancellation, privacy, terms | 8 | 8 |
| Real work | `/case-studies`, `/reviews`, `/p/<handle>` | only while published | only while published |

"Service for a kind of project" is the `/for/<use>` variant. There is no separate `for`, `answers` or `item` address beyond the ones above. The grid files alone hold 4,866,085,590 pages with chains off and 4,888,546,368 with all nine on (under the 5 billion cap; `retired.test.ts`).

## 3. Sections, mapped to the CarmaCars vehicle page template

| CarmaCars template section | Here |
|---|---|
| H1, breadcrumb | Every inner page: one h1, visible breadcrumb and Breadcrumb JSON-LD |
| Intro description | Intro block written from the page's own facts |
| Specifications table | Chain facts with source and date; coin facts from the open token lists; place figures (GeoNames, census) |
| Features | What is included; how it runs |
| Rates table | Our price and timeline (chain, cost, comparison pages, from Search pages); "Packages start from" on service, coin reason and place hub pages once an Admin shows prices |
| Who can rent it | Official pages we read about crypto marketing, per region; stage and kind of project sections |
| Pickup and delivery | Work is online: the place paragraph says so |
| FAQ | Questions answered with the page's own figures; FAQPage JSON-LD |
| Similar cars | Related pages, nearby places, sibling reasons, playbooks |
| Every offer | The list of all services on every search family (`ServiceBar` or the services section of the board), in the app too; `src/site.test.ts` fails if a family loses it |
| Reviews | Real published reviews only, on service pages and `/reviews` |
| Photos, live availability, staff note | Not applicable to a service: none is invented |

Structured data: Organization and WebSite everywhere; Breadcrumb on inner pages; Service, FAQPage, Article, HowTo, WebApplication or ItemList where the page is one.

## 4. Sitemaps and links

`/sitemap.xml` is the index: `pages.xml` (fixed, service, playbook, base chain, comparison and letter pages), `notes.xml`, then the grid files, 50,000 addresses each. The footer links every service, tool, playbooks, compare, coins, places and notes. Titles are 20 to 60 characters, except 4,427 of the 265,125 place hubs whose place name alone is long (a name is never cut: it tells two places apart). Descriptions are 70 to 160 and end in a whole sentence; a comparison page in one of the few places with a very long name (6 of 4,424 at most) is cut at a word.

## 5. Open

- Chains and prices: the owner switches on the chains we deliver on and enters prices (Admin, Search pages). Until then the chain, cost and comparison families have no page.
- Reviews and case studies: wait for real ones.
- French: waits for an owner decision; the site is English only.
- Search volumes: none are known until Search Console is connected (owner).
- Coin market and chain data blocks: not built (`docs/seo/grid.md`).
