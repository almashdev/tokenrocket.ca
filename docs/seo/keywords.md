# TokenRocket keyword report and offer check (Dec 25, 2026)

For REQ-012. Read from the code on origin/main and from web search. The site is not live on our server, so nothing here was checked on a live page.

**No search volumes.** Search Console is not connected. Volumes, clicks and positions come once it is. The order below is a judgement from search result pages, not from data.

State: **has** = a page targets it. **weak** = a page touches it, or the page exists but is noindex or thin by default. **missing** = no page.
"Who ranks" = a result seen on Dec 25 in a US web search. It is a sample, not a rank check.

## 1. Head terms

| Keyword | Intent | Our page | State | Who ranks now |
|---|---|---|---|---|
| web3 marketing agency | hire | `/` and `/services` | has | [list page](https://influencermarketinghub.com/web3-marketing-agencies/), [directory](https://clutch.co/agencies/blockchain-marketing/web3) |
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
| crypto influencer post price | price | `/services/kol-influencer-distribution` | has | [price list](https://plasbit.com/blog/crypto-influencer-price-list) |
| cost to launch a token on Solana | price | `/cost/token-launch-strategy/solana` | weak (off by default; our fee and network fees only) | [cost guide](https://madeonsol.com/blog/how-much-cost-launch-token-solana) |
| crypto community manager cost | price | `/services/community-growth` | has (method, no figure of others) | [freelance marketplace](https://www.upwork.com/services/community-management/get/crypto-blockchain) |

## 3. Comparison terms

| Keyword | Intent | Our page | State | Who ranks now |
|---|---|---|---|---|
| Zealy vs Galxe | choose | `/playbooks/zealy-vs-galxe` | has | [comparison page](https://madeonsol.com/compare/galxe-vs-zealy), [post](https://dev.to/wevolv3_c2aea5159adf3b85f/galxe-vs-zealy-roi-which-web3-platform-drives-better-results-3b47) |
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
| How much does a web3 marketing agency cost? ([source](https://coinlaunch.space/blog/crypto-marketing-cost/)) | `/services/<service>` cost questions (method, our price when shown) |
| What is the minimum budget to market a crypto project? (same source) | `/services/<service>` cost questions |
| How much does a crypto press release cost? (same source) | missing: no cited source held |
| Why do two agencies quote such different prices? (same source) | `/services/<service>` cost questions |
| Which questions should we ask an agency on the first call? | `/playbooks/vet-a-crypto-marketing-agency` |
| Zealy or Galxe, which should we use? | `/playbooks/zealy-vs-galxe` |
| Which chain has the lowest fees? | `/playbooks/choose-a-chain-for-your-launch` (points to chain pages, which are off) |
| Is #ad enough on a creator post? | `/playbooks/kol-campaigns-and-disclosure` |
| What share of supply should go to an airdrop? | `/playbooks/plan-an-airdrop` |
| How long should the plan after launch be? | `/playbooks/retention-after-launch` |

## 6. Gaps, most important first (checked against the code, Jan 2, 2027)

1. **Chain and cost pages are off by default.** By design. Owner step: switch on in Admin > Search pages the chains we deliver on, and enter prices (`db/migrations/0016_seo_pages.sql:29`).
2. **"web3 marketing agency" in a title.** Built: `src/lib/pages.ts` (home and `/services` titles).
3. **Cost questions.** Built: `src/features/site/costs.ts` (cost, smallest budget, creator post price with its source, why quotes differ). Open: press release cost, no price of ours and no cited source held.
4. **Zealy vs Galxe page.** Built: `/playbooks/zealy-vs-galxe` (`src/features/playbooks/content/community.ts`).
5. **Comparison front page.** Built: `src/app/(site)/compare/page.tsx`, linked from the footer.
6. **Stage and use case pages need a chain.** Open while every chain is off (step 1).
7. **Proof pages.** Open until something real is published.
8. **"Six services" typed by hand.** Built: `src/features/site/services.ts` counts the live list.

## 7. Places to be listed (free and honest only, no paid links)

- [Clutch, web3 marketing](https://clutch.co/agencies/blockchain-marketing/web3): check the current free listing terms. Reviews only from real clients.
- [DesignRush, web3](https://www.designrush.com/agency/digital-marketing/web3): check for a free listing. Skip paid placement.
- List articles such as [this one](https://influencermarketinghub.com/web3-marketing-agencies/): ask for inclusion only if no payment is needed.

## 8. Offer check (Jan 2, 2027)

Offers: six services (`db/migrations/0007_site.sql:78-116`) and three free tools. No separate packages are in the code.

Every search page family shows all six services in its body, linked, on the website and in the app, and the footer lists them on every public page.

| Page family | Where the list is |
|---|---|
| `/services`, home, `/about`, `/faq` | the page's own service list |
| `/services/<service>` | its own title and "Related services" |
| chain, cost, comparison, coin pages | services section of the board (`src/features/seo-pages/view.tsx`, `compare-view.tsx`, `crypto-view.tsx`) |
| `/compare` | `src/app/(site)/compare/page.tsx` |
| `/in/<place>` | "Services for teams in ..." (`src/lib/seo-grid/hub.ts`), all six first, then chain pages |
| `/in`, `/crypto`, `/crypto-list/<letter>`, `/playbooks`, `/playbooks/<guide>`, `/notes`, `/notes/<note>`, `/tools`, `/tools/<tool>`, `/how-we-work` | `ServiceBar` (`src/features/site/service-bar.tsx`) |

`src/site.test.ts` fails if a family loses the list.
