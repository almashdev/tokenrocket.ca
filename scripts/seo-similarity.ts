// How alike are sibling search pages? Reads real pages from a running server, keeps the words of <main> (no form, no menu, no
// footer), and prints for each family: the words of its shortest page and the shared five-word runs between siblings (0 to 100%).
//   node --experimental-strip-types scripts/seo-similarity.ts http://localhost:3105
// Families whose base pages are not switched on answer 404 and are reported as "not served".
import { similarity } from '../src/features/seo-pages/text.ts';

const base = (process.argv[2] ?? 'http://localhost:3105').replace(/\/$/, '');
const COINS = ['uniswap', 'chainlink', 'aave', 'pepe', 'arbitrum', 'dogecoin', 'maker', 'the-graph'];
const PLACES = ['canada', 'united-kingdom', 'germany', 'japan', 'united-states', 'canada-ontario-toronto', 'canada-british-columbia-vancouver', 'canada-quebec-montreal'];
const CHAINS = ['solana', 'base', 'ethereum'];
const S = '/services/token-launch-strategy/solana';
export const FAMILIES: Record<string, string[]> = {
  'coin': COINS.map((c) => `/crypto/${c}`),
  'coin x reason, one reason': COINS.map((c) => `/crypto/${c}/grow-a-discord`),
  'coin x reason, one coin': ['launch-a-token', 'explain-tokenomics', 'grow-a-discord', 'run-a-quest-campaign', 'raise-awareness', 'keep-holders-active'].map((r) => `/crypto/uniswap/${r}`),
  'coin x feature, one coin': ['written-proposal', 'client-account', 'pay-in-crypto', 'no-promises'].map((f) => `/crypto/uniswap/launch-a-token/${f}`),
  'coin in a place': PLACES.map((p) => `/crypto/uniswap/launch-a-token/in/${p}`),
  'place': PLACES.map((p) => `/in/${p}`),
  'service': ['token-launch-strategy', 'community-growth', 'kol-influencer-distribution', 'zealy-galxe-campaigns', 'crypto-marketing-campaigns', 'post-launch-retention'].map((v) => `/services/${v}`),
  'service x chain': CHAINS.map((c) => `/services/token-launch-strategy/${c}`),
  'stage': ['pre-seed', 'live', 'relaunch'].map((s) => `${S}/stage/${s}`),
  'use case': ['defi', 'gaming', 'nft', 'memecoin', 'infrastructure'].map((u) => `${S}/for/${u}`),
  'service in a place': PLACES.map((p) => `${S}/in/${p}`),
  'cost': CHAINS.map((c) => `/cost/token-launch-strategy/${c}`),
  'compare chains': ['base-vs-solana', 'ethereum-vs-solana', 'base-vs-ethereum'].map((c) => `/compare/chains/${c}/token-launch-strategy`),
  'letter list': ['a', 'b', 'c', 'x', '0'].map((l) => `/crypto-list/${l}`),
  'playbook': ['token-launch-checklist', 'vesting-and-unlock-schedules', 'quests-and-sybil-accounts', 'crypto-marketing-rules-by-region', 'measure-a-crypto-campaign', 'plan-an-airdrop'].map((p) => `/playbooks/${p}`)
};
export function mainText(html: string): string {
  const main = /<main[\s\S]*?<\/main>/.exec(html)?.[0] ?? '';
  return main.replace(/<(script|style|form|nav)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
}
console.log('family | pages | fewest words | mean alike | most alike');
for (const [name, paths] of Object.entries(FAMILIES)) {
  const text: Array<[string, string]> = [];
  for (const p of paths) { const r = await fetch(base + p, { redirect: 'manual' }); if (r.status === 200) text.push([p, mainText(await r.text())]); }
  if (text.length < 2) { console.log(`${name} | ${text.length} | not served`); continue; }
  const pairs: number[] = [];
  for (let i = 0; i < text.length; i++) for (let j = i + 1; j < text.length; j++) pairs.push(similarity(text[i]![1], text[j]![1]));
  const words = Math.min(...text.map(([, t]) => t.split(' ').length));
  console.log(`${name} | ${text.length} | ${words} | ${Math.round((100 * pairs.reduce((a, b) => a + b, 0)) / pairs.length)}% | ${Math.round(100 * Math.max(...pairs))}%`);
}
