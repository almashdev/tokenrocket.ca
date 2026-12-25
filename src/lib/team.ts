import { HANDLE_RE, pagePath } from '@almash/kit/personal-page/model';
import type { TeamMember } from './site-types.ts';

// The words and addresses of the personal pages (REQ-115), shared by the page, the lists of the site and the phone app. Pure.
/** The handle a form names, or null: only a well-formed one goes further. */
export const handleOf = (v: unknown): string | null => (typeof v === 'string' && HANDLE_RE.test(v) ? v : null);
export const firstName = (name: string): string => name.trim().split(/\s+/)[0]!;
/** The photo's address; the file's own name changes with each photo, so a new one shows at once. */
export const photoUrl = (handle: string, key: string): string => `${pagePath(handle)}/photo?v=${key.replace(/^.*\//, '')}`;
/** Title and description that fit a search result, whatever a person wrote. */
export function personInfo(m: Pick<TeamMember, 'handle' | 'name' | 'headline' | 'updated_at'>) {
  const n = m.name, about = m.headline?.replace(/[\s.!]+$/, ''), end = 'See the services they work on and send a message about your project.';
  const long = `Meet ${n} at TokenRocket: ${about}. ${end}`;
  return { path: pagePath(m.handle), label: n, title: [`${n}, Web3 growth and launches`, `${n}, Web3 growth`, n].find((t) => t.length <= 46) ?? n.slice(0, 46).trimEnd(),
    description: about && long.length <= 158 ? long : `Meet ${n} at TokenRocket. ${end}`, lastmod: m.updated_at };
}
