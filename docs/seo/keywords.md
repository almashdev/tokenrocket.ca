# TokenRocket keyword report and offer check (Dec 25, 2026)

For REQ-012. Read from the code on origin/main and from web search. The site is not live on our server, so nothing here was checked on a live page.

**No search volumes.** Search Console is not connected. Volumes, clicks and positions come once it is. The order below is a judgement from search result pages, not from data.

State: **has** = a page targets it. **weak** = a page touches it, or the page exists but is noindex or thin by default. **missing** = no page.
"Who ranks" = a result seen on Dec 25 in a US web search. It is a sample, not a rank check.

## 1. Head terms

| Keyword | Intent | Our page | State | Who ranks now |
|---|---|---|---|---|
| web3 marketing agency | hire | `/` and `/services` | weak | [list page](https://influencermarketinghub.com/web3-marketing-agencies/), [directory](https://clutch.co/agencies/blockchain-marketing/web3) |
| crypto marketing agency | hire | `/services/crypto-marketing-campaigns` | weak | [list page](https://marketerhire.com/blog/best-crypto-marketing-agency) |
| token launch services | hire | `/services/token-launch-strategy` | has | [list page](https://influencermarketinghub.com/web3-marketing-agencies/) |
| token launch checklist | learn | `/playbooks/token-launch-checklist` | has | guides and list posts, [example](https://www.hypelab.com/blog/token-launch-advertising-playbook) |
| crypto community management | hire | `/services/community-growth` | has | freelance marketplaces, [example](https://www.upwork.com/services/community-management/get/crypto-blockchain) |
| crypto KOL marketing | hire | `/services/kol-influencer-distribution` | has | [list page](https://beincrypto.com/top-picks/top-kol-agencies-crypto-web3) |
| Zealy and Galxe campaigns | hire | `/services/zealy-galxe-campaigns` | has | guides and tool pages |
| post token launch retention | learn, hire | `/services/post-launch-retention`, `/playbooks/retention-after-launch` | has | [guide](https://www.hypelab.com/blog/post-token-launch-user-retention) |
| memecoin marketing agency | hire | `/services/<service>/<chain>/for/memecoin` | weak (chain pages off) | [list page](https://influencermarketinghub.com/meme-coin-marketing-agencies/) |

## 2. Cost and fee questions

| Keyword | Intent | Our page | State | Who ranks now |
|---|---|---|---|---|
| token launch marketing cost | price | `/cost/<service>/<chain>` | weak (noindex until chain and price are set) | [price breakdown](https://coinlaunch.space/blog/crypto-marketing-cost/), [budget guide](https://www.wallstreetmojo.com/crypto-marketing-budget-token-launch/) |
| crypto marketing agency cost | price | FAQ in `/playbooks/vet-a-crypto-marketing-agency` | weak (no figure) | [price breakdown](https://coinlaunch.space/blog/crypto-marketing-cost/) |
| crypto influencer post price | price | `/services/kol-influencer-distribution` | missing | [price list](https://plasbit.com/blog/crypto-influencer-price-list) |
| cost to launch a token on Solana | price | `/cost/token-launch-strategy/solana` | weak (off by default; our fee and network fees only) | [cost guide](https://madeonsol.com/blog/how-much-cost-launch-token-solana) |
| crypto community manager cost | price | `/services/community-growth` | missing | [freelance marketplace](https://www.upwork.com/services/community-management/get/crypto-blockchain) |

## 3. Comparison terms

| Keyword | Intent | Our page | State | Who ranks now |
|---|---|---|---|---|
| Zealy vs Galxe | choose | one FAQ line on `/services/zealy-galxe-campaigns` | weak | [comparison page](https://madeonsol.com/compare/galxe-vs-zealy), [post](https://dev.to/wevolv3_c2aea5159adf3b85f/galxe-vs-zealy-roi-which-web3-platform-drives-better-results-3b47) |
| crypto agency vs in-house team | choose | `/compare/in-house-vs-agency/<service>/<chain>` | weak (linked only from chain pages) | agency blog posts |
| launchpad vs own launch | choose | `/compare/launchpad-vs-own-launch/<chain>` | weak (same) | [launchpad list](https://cryptonews.com/cryptocurrency/best-solana-launchpads/) |
| how to choose a web3 marketing agency | choose | `/playbooks/vet-a-crypto-marketing-agency` | has | [guide](https://beincrypto.com/learn/web3-marketing-agency) |
| Solana vs Base for a token launch | choose | `/compare/chains/<a>-vs-<b>/<service>`, `/playbooks/choose-a-chain-for-your-launch` | weak | no result checked |
| best web3 marketing agencies | shortlist | none on our site (a list to be on, not a page to write) | missing | [directory](https://clutch.co/agencies/blockchain-marketing/web3), [directory](https://www.designrush.com/agency/digital-marketing/web3) |

## 4. Per chain and per coin

The nine chains in the code: Solana, Base, Ethereum, BNB Chain, Arbitrum, TON, Sui, Polygon, Avalanche. All start switched off (`db/migrations/0016_seo_pages.sql:29`).

| Keyword | Our page | State | Who ranks now |
|---|---|---|---|
| Solana token launch marketing | `/services/token-launch-strategy/solana` | weak (off) | [guide](https://madeonsol.com/blog/solana-token-launch-marketing-guide) |
| BNB Chain memecoin marketing | `/services/crypto-marketing-campaigns/bnb-chain/for/memecoin` | weak (off) | [guide](https://techbullion.com/the-ultimate-guide-to-bnb-memecoin-marketing-in-2026/) |
| Base, Ethereum, Arbitrum, Polygon, Avalanche, Sui launch marketing | `/services/<service>/<chain>` | weak (off) | general agency lists; no chain result checked for the last four |
| TON, Telegram mini app marketing | `/services/community-growth/ton` | weak (off) | mostly news, [example](https://decrypt.co/289771/tap-to-earn-telegram-ton-society) |
| [coin] marketing, [coin] community growth | `/crypto/<coin>`, `/crypto/<coin>/<reason>` | has | not checked coin by coin |
| web3 marketing in [country] | `/in/<place>` | has | [directory by country](https://clutch.co/agencies/blockchain-marketing/web3/uk) |

## 5. Questions people ask, and where we answer

| Question (seen on a ranking page or in our market) | Where we answer |
|---|---|
| How much does a web3 marketing agency cost? ([source](https://coinlaunch.space/blog/crypto-marketing-cost/)) | `/playbooks/vet-a-crypto-marketing-agency`, `/faq` (method, no figure) |
| What is the minimum budget to market a crypto project? (same source) | missing. Budget bands on the service page are the closest |
| How much does a crypto press release cost? (same source) | missing. We have a media coverage reason on `/crypto/<coin>/book-media-coverage` |
| Why do two agencies quote such different prices? (same source) | missing |
| Which questions should we ask an agency on the first call? | `/playbooks/vet-a-crypto-marketing-agency` |
| Zealy or Galxe, which should we use? | `/services/zealy-galxe-campaigns` FAQ |
| Which chain has the lowest fees? | `/playbooks/choose-a-chain-for-your-launch` (points to chain pages, which are off) |
| Is #ad enough on a creator post? | `/playbooks/kol-campaigns-and-disclosure` |
| What share of supply should go to an airdrop? | `/playbooks/plan-an-airdrop` |
| How long should the plan after launch be? | `/playbooks/retention-after-launch` |

## 6. Gaps, most important first

1. **Chain and cost pages are invisible by default.** Chains are off and prices are empty, so `/services/<service>/<chain>`, `/cost/...` and their comparisons are not indexed. Owner step in Admin > Search pages and Admin > Prices; the switch is at `db/migrations/0016_seo_pages.sql:29`. Turn on only chains we really deliver on.
2. **No title or h1 says "web3 marketing agency".** `src/lib/pages.ts:9-10` and `src/features/site/sections/hero-section.tsx:11-13`.
3. **Cost questions have no plain answer.** `src/app/(site)/services/[slug]/page.tsx:50-52` says there is no price list, then can print "Packages start from". Fix the wording, and answer budget, KOL and press release cost there, using only our own set prices or a cited source with its date.
4. **No Zealy vs Galxe page.** Only one FAQ line (`db/migrations/0007_site.sql:102`). Add a sourced playbook in `src/features/playbooks/content/community.ts`.
5. **Comparisons have no front page.** There is no `src/app/(site)/compare/page.tsx`; links come only from chain pages that pass the gate (`src/features/seo-pages/view.tsx:80-81`). Add a hub and a footer link (`src/features/site/footer.tsx:7`).
6. **Stage and use case pages need a chain.** Memecoin, DeFi, gaming, NFT and infrastructure exist only under a chain (`src/lib/seo-grid/dims.ts:15-27`, `src/features/seo-pages/view.tsx:85-86`), so they are hidden while chains are off.
7. **No proof pages until something is published.** Case studies and reviews are listed only with real records (`src/lib/pages.ts:37-39`). Publish real ones only.
8. **"Six services" is typed by hand** in `src/app/(site)/services/page.tsx:18` and `src/lib/pages.ts:10`. It goes wrong if a service is added or switched off.

## 7. Places to be listed (free and honest only, no paid links)

- [Clutch, web3 marketing](https://clutch.co/agencies/blockchain-marketing/web3): check the current free listing terms. Reviews only from real clients.
- [DesignRush, web3](https://www.designrush.com/agency/digital-marketing/web3): check for a free listing. Skip paid placement.
- List articles such as [this one](https://influencermarketinghub.com/web3-marketing-agencies/): ask for inclusion only if no payment is needed.

## 8. Offer check

Offers: six services (`db/migrations/0007_site.sql:78-116`: token launch strategy, community growth, KOL and influencer distribution, Zealy and Galxe campaigns, crypto marketing campaigns, post-launch retention). Also three free tools (`src/features/tools/plan.ts:7-11`). No separate packages are in the code.

The footer lists all six services and all three tools (`src/features/site/footer.tsx:13`), and it is on every public page (`src/app/(site)/layout.tsx:22`). So **every SEO page family passes**. The list comes from the database, so a new service appears by itself. The top menu has one "Services" link, not the six (`src/features/site/menu.ts:4-5`).

| Page family | All six in the page body | All six on the page |
|---|---|---|
| Home | yes, `src/app/(site)/page.tsx:35` | yes |
| `/services`, `/services/<service>` | yes, `services/page.tsx:19-26`, `services/[slug]/page.tsx:73-75` | yes |
| `/about`, `/faq` | yes, `about/page.tsx:23`, `faq/page.tsx:16` | yes |
| `/services/<service>/<chain>`, `/cost/...` | no, own service and a link to all (`view.tsx:119`) | yes, footer |
| `/compare/...` | no, the compared sides only (`compare-view.tsx:59-62`) | yes, footer |
| `/crypto`, `/crypto-list/<letter>` | no | yes, footer |
| `/crypto/<coin>/...` | no, reasons and one service (`crypto-view.tsx:64-66`) | yes, footer |
| `/in/<place>` | yes, unless chain pages pass, then only services with such pages (`src/lib/seo-grid/hub.ts:23`) | yes, footer |
| `/playbooks/...` | no, related services only (`playbooks/view.tsx:86`) | yes, footer |
| `/notes`, `/tools`, `/how-we-work`, `/contact` | not checked in the body | yes, footer |

If "a list bar on every page" must mean a visible bar near the top, the chain, comparison, coin and playbook pages do not have one yet. One shared service bar in `src/features/site/inner-shell.tsx:5-24` would cover all inner pages.
