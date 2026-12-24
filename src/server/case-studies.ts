import 'server-only';
import { rpc } from '@/lib/db/repo';
import { freshSite } from '@/lib/site';
import { linkTokenHash } from '@/lib/link-token';
import { kickEmail } from './email-pipeline';

export interface CaseResult { label: string; value: string; unit: string; source_url: string | null; source_note: string | null; week_start: string }
export interface PublicCase { slug: string; title: string; name: string | null; challenge: string; work: string; quote: string | null; quote_by: string | null; published_at: string; updated_at: string; results: CaseResult[] }

/** One published case study, read from the database each time: a withdrawn one is gone at once. */
export const publicCase = (slug: string): Promise<PublicCase | null> => (/^[a-z0-9-]{3,80}$/.test(slug) ? rpc<PublicCase | null>('case_public', { p_slug: slug }) : Promise.resolve(null));

/** The client's answer from the private link (the website form and the app). The lists on the site are read afresh after it. */
export async function answerCase(token: string, p: Record<string, unknown>, rateKey: string): Promise<void> {
  await rpc('case_answer', { p_token_sha256: await linkTokenHash(token), p, p_rate_key: rateKey });
  freshSite();
  await kickEmail().catch(() => undefined);
}
