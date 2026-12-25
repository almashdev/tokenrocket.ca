import type { Source } from './types.ts';

// Every public source a playbook or a place page cites. `dated` is the date the page itself shows (null when it shows none) and
// `read` is the day we read it. When a source is read again and the text still holds, only `read` moves.
const R = '2026-12-24';
const S = (publisher: string, title: string, url: string, dated: string | null, read = R): Source => ({ publisher, title, url, dated, read });
export const SOURCES = {
  'ftc-faq': S('US FTC', 'Endorsement Guides: What People Are Asking', 'https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking', '2025-07-15'),
  'ftc-101': S('US FTC', 'Disclosures 101 for Social Media Influencers', 'https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers', null),
  'ftc-fake': S('US FTC', 'Final rule banning fake reviews and testimonials', 'https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials', '2024-08-14'),
  'ftc-scams': S('US FTC', 'What to know about cryptocurrency and scams', 'https://consumer.ftc.gov/articles/what-know-about-cryptocurrency-scams', null),
  'sec-2026': S('US SEC', 'Interpretation 33-11412 on crypto assets', 'https://www.sec.gov/files/rules/interp/2026/33-11412.pdf', '2026-03-17'),
  'sec-2026-pr': S('US SEC', 'Press release 2026-30 on crypto assets', 'https://www.sec.gov/newsroom/press-releases/2026-30-sec-clarifies-application-federal-securities-laws-crypto-assets', '2026-03-17'),
  'sec-touting': S('US SEC', 'Press release 2022-183 on an undisclosed paid post', 'https://www.sec.gov/newsroom/press-releases/2022-183', '2022-10-03'),
  'doj-wash': S('US Attorney, Massachusetts', 'Charges over wash trading and market manipulation', 'https://www.justice.gov/usao-ma/pr/eighteen-individuals-and-entities-charged-international-operation-targeting-widespread', '2024-10-09'),
  'fca-marketing': S('UK FCA', 'Cryptoasset firms marketing to UK consumers', 'https://www.fca.org.uk/firms/cryptoassets/marketing-uk-consumers', '2026-11-23'),
  'fca-2023': S('UK FCA', 'Rules for marketing cryptoassets', 'https://www.fca.org.uk/news/press-releases/fca-introduces-tough-new-rules-marketing-cryptoassets', '2023-06-08'),
  'fca-social': S('UK FCA', 'FG24/1 on financial promotions on social media', 'https://www.fca.org.uk/publication/finalised-guidance/fg24-1.pdf', '2024-03-26'),
  'fca-2027': S('UK FCA', 'The rules for the UK crypto regime', 'https://www.fca.org.uk/news/press-releases/fca-sets-landmark-crypto-rules-cement-uks-place-global-hub', '2026-06-30'),
  'mica-4': S('ESMA rulebook', 'MiCA Article 4, offers to the public', 'https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mica/article-4-offers-public-crypto-assets-other', null),
  'mica-6': S('ESMA rulebook', 'MiCA Article 6, the white paper', 'https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mica/article-6-content-and-form-crypto-asset', null),
  'mica-7': S('ESMA rulebook', 'MiCA Article 7, marketing communications', 'https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mica/article-7-marketing-communications', null),
  'esma-end': S('ESMA', 'Statement on the end of MiCA transitional periods', 'https://www.esma.europa.eu/sites/default/files/2026-04/ESMA75-113276571-1679_Statement_on_the_end_of_transitional_periods_under_MiCA.pdf', '2026-04-17'),
  'eu-hub': S('European Commission', 'Influencer Legal Hub', 'https://commission.europa.eu/topics/consumers/consumer-rights-and-complaints/influencer-legal-hub_en', null),
  'csa-46-308': S('Canadian Securities Administrators', 'Staff Notice 46-308 on token offerings', 'https://www.osc.ca/en/securities-law/instruments-rules-policies/4/46-308/csa-staff-notice-46-308-securities-law', '2018-06-11'),
  'csa-21-330': S('Canadian Securities Administrators', 'Staff Notice 21-330 on advertising by trading platforms', 'https://asc.ca/-/media/ASC-Documents-part-1/Regulatory-Instruments/2021/09/5975944-_-CSA-IIROC-Notice-21-330.pdf', '2021-09-23'),
  'csa-31-369': S('Canadian Securities Administrators', 'Staff Notice 31-369 on finfluencers', 'https://www.bcsc.bc.ca/-/media/PWS/New-Resources/Securities-Law/Instruments-and-Policies/Policy-3/31369-CSA-and-CIRO-Staff-Notice-December-11-2025.pdf', '2025-12-11'),
  'cb-influencer': S('Competition Bureau Canada', 'Influencer marketing and the Competition Act', 'https://competition-bureau.canada.ca/en/deceptive-marketing-practices/types-deceptive-marketing-practices/influencer-marketing-and-competition-act', '2022-01-19'),
  'adstandards': S('Ad Standards Canada', 'Influencer marketing disclosure guidelines', 'https://adstandards.ca/wp-content/uploads/Ad-Standards-Influencer-Marketing-Disclosure-Guidelines-2025-10-08.pdf', '2025-10-08'),
  'arb-supply': S('Arbitrum Foundation', 'Airdrop eligibility and token distribution', 'https://docs.arbitrum.foundation/airdrop-eligibility-distribution', null),
  'arb-sybil': S('Arbitrum Foundation', 'Sybil detection method', 'https://www.github.com/ArbitrumFoundation/sybil-detection', null),
  'airdrop-paper': S('Messias, Yaish and Livshits', 'Airdrops: Giving Money Away Is Harder Than It Seems', 'https://arxiv.org/html/2312.02752v4', '2025-07-21'),
  'zealy-human': S('Zealy', 'Proof of humanity task', 'https://zealy.io/docs/tasks/proof-of-humanity', null),
  'galxe-sybil': S('Galxe', 'Identity use cases', 'https://docs.galxe.com/identity/use-cases/ideas', null),
  'human-guide': S('human.tech', 'When to start verifying users', 'https://human.tech/blog/proof-of-humanity-and-sybil-defense-for-web3-communities-when-to-start-verifying-users-and-what-tools-to-use', null),
  'oz-vesting': S('OpenZeppelin', 'Finance contracts: VestingWallet', 'https://docs.openzeppelin.com/contracts/api/finance', null),
  'erc20': S('Ethereum EIPs', 'ERC-20 token standard', 'https://eips.ethereum.org/EIPS/eip-20', '2015-11-19'),
  'solana-tokens': S('Solana', 'Tokens on Solana', 'https://solana.com/docs/tokens', null),
  'solana-hook': S('Solana', 'Transfer hook extension', 'https://solana.com/docs/tokens/extensions/transfer-hook', null),
  'eth-rollups': S('ethereum.org', 'Optimistic rollups', 'https://ethereum.org/developers/docs/scaling/optimistic-rollups/', '2026-11-23'),
  'stages': S('ETHBEAT', 'The rollup stages framework', 'https://ethbeat.org/stages', null),
  'eth-security': S('ethereum.org', 'Smart contract security', 'https://ethereum.org/developers/docs/smart-contracts/security/', null),
  'tob-workflow': S('Trail of Bits, on ethereum.org', 'Smart contract security checklist', 'https://ethereum.org/developers/tutorials/secure-development-workflow.md', '2020-09-07'),
  'cantina-prep': S('Cantina', 'Prepare for a smart contract review', 'https://cantina.xyz/blog/prepare-for-a-smart-contract-review', null),
  'discord-raids': S('Discord', 'How to protect your server from raids', 'https://support.discord.com/hc/en-us/articles/10989121220631-How-to-Protect-Your-Server-from-Raids-101', null),
  'discord-safe': S('Discord', 'Four steps to a safer server', 'https://discord.com/safety/360043653152-four-steps-to-a-super-safe-server', null),
  'discord-levels': S('Discord', 'Verification levels', 'https://support.discord.com/hc/en-us/articles/216679607-Verification-Levels', null),
  'tg-faq': S('Telegram', 'Telegram FAQ', 'https://telegram.org/faq', null),
  'tg-spam': S('Telegram', 'Spam FAQ', 'https://telegram.org/faq_spam', null),
  'tg-slow': S('Telegram', 'Slow mode and admin titles', 'https://telegram.org/blog/silent-messages-slow-mode', '2019-08-09'),
  'llama': S('DefiLlama', 'How total value locked is counted', 'https://docs.llama.fi/', null),
  'ga-utm': S('Google Analytics', 'Campaign data with custom URLs', 'https://support.google.com/analytics/answer/10917952?hl=en', null)
} satisfies Record<string, Source>;
export type SourceId = keyof typeof SOURCES;
export const sourceById = (id: string): Source | null => (SOURCES as Record<string, Source>)[id] ?? null;
