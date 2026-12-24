import type { Playbook, PlaybookDate, Source } from './types.ts';
import { sourceById } from './sources.ts';
import { DATES } from './dates.ts';
import { PLAN } from './content/plan.ts';
import { COMMUNITY } from './content/community.ts';
import { CAMPAIGNS } from './content/campaigns.ts';

export const PLAYBOOKS: readonly Playbook[] = [...PLAN, ...COMMUNITY, ...CAMPAIGNS];
export const TOPICS = ['Plan', 'Community', 'Campaigns', 'Rules'] as const;
export const PLAYBOOKS_PATH = '/playbooks';
export const playbookPath = (slug: string): string => `${PLAYBOOKS_PATH}/${slug}`;
export const playbookBySlug = (slug: string): Playbook | null => PLAYBOOKS.find((p) => p.slug === slug) ?? null;
export const datesOf = (slug: string): PlaybookDate => DATES[slug]!;
/** The day the newest change to any playbook was made: the last change of the library page. */
export const newestUpdate = (): string => PLAYBOOKS.map((p) => datesOf(p.slug).updated).sort().at(-1)!;

const MARK = / ?\[\[([a-z0-9-]+)\]\]/g;
/** The text with each source mark written as a Markdown link to the source. */
export const linked = (md: string): string => md.replace(MARK, (_, id: string) => { const s = sourceById(id); return s ? ` ([${s.publisher}](${s.url}))` : ''; });
/** The text with each source mark written as the source's name, for the app (its text blocks carry no links). */
export const named = (md: string): string => md.replace(MARK, (_, id: string) => { const s = sourceById(id); return s ? ` (${s.publisher})` : ''; });
export const marksIn = (md: string): string[] => [...md.matchAll(MARK)].map((m) => m[1]!);
export const sourcesOf = (p: Playbook): Source[] => p.sources.map((id) => sourceById(id)).filter((s): s is Source => !!s);

/** Everything a reader reads. The related links are left out: a new link is not a change of the text. */
export const contentOf = (p: Playbook): string => JSON.stringify([p.title, p.h1, p.description, p.lead, p.facts, p.sections, p.faq, p.sources]);
export const wordsOf = (p: Playbook): number => [p.lead, ...p.facts.flat(), ...p.sections.flatMap((s) => [s.heading, s.md.replace(MARK, ''), ...(s.table ? [...s.table.head, ...s.table.rows.flat()] : [])]), ...p.faq.flatMap((f) => [f.q, f.a])].join(' ').split(/\s+/).filter(Boolean).length;
export const minutesOf = (p: Playbook): number => Math.max(1, Math.round(wordsOf(p) / 220));

export const playbooksForService = (service: string): Playbook[] => PLAYBOOKS.filter((p) => p.services.includes(service));
/** The playbook that goes deepest on a reason a team comes to us (the coin pages); every reason has one. */
const FOR_REASON: Record<string, string> = {
  'launch-a-token': 'token-launch-checklist', 'plan-launch-day': 'token-launch-checklist', 'explain-tokenomics': 'tokenomics-document', 'prepare-listing-materials': 'tokenomics-document',
  'grow-a-discord': 'run-a-safe-crypto-community', 'grow-a-telegram-group': 'run-a-safe-crypto-community', 'moderate-your-community': 'run-a-safe-crypto-community', 'run-an-ambassador-program': 'retention-after-launch',
  'host-community-events': 'retention-after-launch', 'stop-impersonators': 'run-a-safe-crypto-community', 'find-crypto-creators': 'kol-campaigns-and-disclosure', 'brief-paid-posts': 'kol-campaigns-and-disclosure',
  'schedule-creator-campaign': 'kol-campaigns-and-disclosure', 'run-a-quest-campaign': 'quests-and-sybil-accounts', 'run-an-airdrop-campaign': 'plan-an-airdrop', 'reward-real-users': 'quests-and-sybil-accounts',
  'raise-awareness': 'measure-a-crypto-campaign', 'write-crypto-content': 'crypto-marketing-rules-by-region', 'book-media-coverage': 'vet-a-crypto-marketing-agency', 'partner-with-projects': 'measure-a-crypto-campaign',
  'enter-a-new-language-market': 'crypto-marketing-rules-by-region', 'get-first-users': 'measure-a-crypto-campaign', 'keep-holders-active': 'retention-after-launch', 'restart-after-quiet-period': 'retention-after-launch',
  'report-what-works': 'measure-a-crypto-campaign', 'announce-a-rebrand': 'run-a-safe-crypto-community', 'prepare-an-nft-mint': 'token-launch-checklist', 'explain-risks-plainly': 'crypto-marketing-rules-by-region'
};
export const playbookForReason = (reason: string): Playbook | null => playbookBySlug(FOR_REASON[reason] ?? '');
