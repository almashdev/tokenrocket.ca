// The fixed dimensions of the TokenRocket page grid (REQ-071): project stage and use case. Chains and services come from the
// database (app.seo_chain, app.service) and places from the shared kit world-places set. These texts describe how we
// plan the work for a stage or a kind of project; none of them states a price, a result or a fact about a market.
export interface Stage { slug: string; name: string; short: string; noun: string; intro: string; covers: string[] }
export interface UseCase { slug: string; name: string; short: string; audience: string; fit: string; tips: string[] }

export const STAGES: readonly Stage[] = [
  { slug: 'pre-seed', name: 'Pre-seed', short: 'pre-seed', noun: 'pre-seed', intro: 'The project has an idea, a team and perhaps a prototype, but no token in the market and no community yet.',
    covers: ['a written plan from the first public post to the launch date', 'the first community channels and their rules', 'a launch calendar with owners and dates', 'what to hold back until the token exists'] },
  { slug: 'live', name: 'Live', short: 'live', noun: 'live', intro: 'The token or product is already live, and the work is to reach and keep the people who would use it.',
    covers: ['an audit of the channels and content already running', 'a campaign plan that builds on what the community already does', 'regular reporting on reach and sign-ups', 'a review point after the first campaign'] },
  { slug: 'relaunch', name: 'Relaunch', short: 'relaunch', noun: 'relaunch', intro: 'The project has been quiet or changed direction, and needs a clear restart with a message people can follow.',
    covers: ['a plain account of what changed and why', 'a restart plan for the channels that went quiet', 'a message check against what the team can show today', 'a calendar for the first weeks after the restart'] }
];
export const USE_CASES: readonly UseCase[] = [
  { slug: 'defi', name: 'DeFi', short: 'DeFi', audience: 'DeFi protocols', fit: 'A DeFi protocol asks people to trust it with funds, so the plan leans on documentation, audits the team has already published and answers to the questions users ask before they deposit.',
    tips: ['Explain how the product works in words a first-time user follows.', 'Link every claim to a document or an on-chain address people can check.', 'Keep the risk language visible, never buried.'] },
  { slug: 'gaming', name: 'Gaming', short: 'gaming', audience: 'blockchain games', fit: 'A blockchain game is judged first as a game, so the plan puts playable content, creators and community events ahead of token talk.',
    tips: ['Show the game being played before showing the token.', 'Work with creators who already stream or review games.', 'Plan events around releases the team can really ship.'] },
  { slug: 'nft', name: 'NFT', short: 'NFT', audience: 'NFT collections', fit: 'An NFT collection lives on its community and its art, so the plan centres on the creators, the story of the collection and clear terms for holders.',
    tips: ['State plainly what a holder receives and what they do not.', 'Give the artists and builders a visible voice.', 'Plan the mint and the weeks after it as one calendar.'] },
  { slug: 'memecoin', name: 'Memecoin', short: 'memecoin', audience: 'memecoin communities', fit: 'A memecoin community moves fast and runs on humour, so the plan keeps the tone of the community while keeping every statement about the token factual and cautious.',
    tips: ['Never imply a price, a listing or a return.', 'Keep the contract address and the official links in one pinned place.', 'Moderate scams and impersonators early.'] },
  { slug: 'infrastructure', name: 'Infrastructure', short: 'infrastructure', audience: 'infrastructure and tooling projects', fit: 'Infrastructure and tooling projects sell to builders, so the plan favours technical guides, developer relations and case studies from teams that use the product.',
    tips: ['Write for the developer who has ten minutes to try it.', 'Publish docs and examples before announcements.', 'Measure sign-ups of builders, not only followers.'] }
];
export const stageBySlug = (s: string | null | undefined): Stage | null => STAGES.find((x) => x.slug === s) ?? null;
export const useBySlug = (s: string | null | undefined): UseCase | null => USE_CASES.find((x) => x.slug === s) ?? null;
