import { compareBases } from '../../lib/seo-grid/grid.ts';

// The front page of the comparisons (REQ-040): how to decide each kind of question, and the comparisons that pass the quality gate.
export const COMPARE_H1 = 'Compare your options before you spend';
export const COMPARE_LEAD = 'Most launch decisions come down to one thing or another. This page takes five common choices, says what settles each one, and links to the side by side pages.';
export interface CompareKind { id: string; heading: string; paragraphs: string[]; prefix?: string; links: Array<{ href: string; label: string }> }
const KINDS: CompareKind[] = [
  { id: 'platforms', heading: 'Zealy or Galxe for a quest campaign', paragraphs: ['Zealy is built around a community board with points and levels, and it publishes its prices. Galxe is built around credentials, such as proof that a wallet did something on chain. The board fits steady community work; credentials fit a campaign aimed at wallet activity.'],
    links: [{ href: '/playbooks/zealy-vs-galxe', label: 'Zealy vs Galxe: costs, checks and rewards' }, { href: '/playbooks/quests-and-sybil-accounts', label: 'Quests and fake accounts' }] },
  { id: 'agency', heading: 'Your own team or an agency', prefix: '/compare/in-house-vs-agency/', paragraphs: ['Count the hours first. A community needs someone present every day, and a launch needs a writer, a planner and a person who reads the numbers. If your team has those hours, keep the work inside. If it does not, compare agencies on written deliverables and on who does the work.'],
    links: [{ href: '/playbooks/vet-a-crypto-marketing-agency', label: 'How to check a crypto marketing agency' }] },
  { id: 'route', heading: 'A launchpad or your own launch', prefix: '/compare/launchpad-vs-own-launch/', paragraphs: ['A launchpad brings an audience and a set process, and it asks for terms in return. Your own launch keeps the terms and the timing in your hands, and every task with them. Read the full terms of the launchpad with a lawyer before you compare anything else.'],
    links: [{ href: '/playbooks/token-launch-checklist', label: 'The token launch checklist' }, { href: '/tools/launch-timeline', label: 'Launch timeline planner' }] },
  { id: 'chains', heading: 'One chain or another', prefix: '/compare/chains/', paragraphs: ['Start from the people, not from the technology. Look at which wallets your first users already have, what one transaction costs them, and which tools your product depends on. Moving a community to a new chain later takes far more work than choosing slowly now.'], links: [{ href: '/playbooks/choose-a-chain-for-your-launch', label: 'How to choose a chain for your launch' }] },
  { id: 'services', heading: 'Which service comes first', prefix: '/compare/services/', paragraphs: ['If few people know the project, reach comes first. If people arrive and leave, work on the community and on retention before you pay for more reach. If the date is fixed and the plan is not, start with launch strategy.'], links: [{ href: '/services', label: 'All services' }, { href: '/tools/launch-readiness', label: 'Launch readiness check' }] }
];
export const COMPARE_FAQ = [
  { q: 'Do you recommend one chain or one platform over the others?', a: 'No. Each page gives the figures we hold with their sources, and the choice depends on your users.' },
  { q: 'Where do the figures come from?', a: 'From the public source named beside each one, with the day it was read. Where we hold no figure, the page says so.' },
  { q: 'Can you help us decide?', a: 'Yes. Tell us the two options in the enquiry form. A person reads it and replies.' }
];
export const compareLabel = (path: string): string => { const t = path.split('/').slice(3).join(' on ').replace(/-vs-/g, ' or ').replace(/-/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
const SHOWN = 24;
/** Every kind with its links: `passing` holds the paths of the base pages that pass the gate. */
export function compareKinds(passing: readonly string[]): CompareKind[] {
  const pairs = passing.map((p) => /^\/services\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(p)).filter((m): m is RegExpExecArray => !!m).map((m) => ({ service: m[1]!, chain: m[2]! }));
  const bases = compareBases(pairs);
  return KINDS.map((k) => ({ ...k, links: [...k.links, ...(k.prefix ? bases.filter((b) => b.startsWith(k.prefix!)).slice(0, SHOWN).map((b) => ({ href: b, label: compareLabel(b) })) : [])] }));
}
