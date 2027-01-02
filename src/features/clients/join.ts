// Two accounts of one person, joined by an Admin (0163): the words of the page and of the app view. Pure.
export interface Side { id: string; name: string; email: string; company: string | null; country: string | null; created_at: string; activated_at: string | null; last_sign_in_at: string | null; projects: number }
export interface Join { keep: Side; drop?: Side; twin: { id: string; name: string; email: string } | null; block?: string | null; moves?: Record<string, number>; same_name?: boolean; no_marketing?: boolean; seen?: string }

const WHAT: Array<[string, string, string]> = [['projects', 'project', 'projects'], ['proposals', 'proposal', 'proposals'], ['invoices', 'invoice', 'invoices'], ['payments', 'payment', 'payments'], ['documents', 'signed document', 'signed documents'],
  ['files', 'file', 'files'], ['messages', 'message', 'messages'], ['updates', 'update in the account', 'updates in the account'], ['reviews', 'review', 'reviews'], ['rewards', 'referral reward', 'referral rewards']];
/** "2 projects", "1 invoice": only what there is. */
export const moving = (m: Record<string, number>): string[] => WHAT.filter(([k]) => (m[k] ?? 0) > 0).map(([k, one, many]) => `${m[k]} ${m[k] === 1 ? one : many}`);
export const sideLines = (s: Side, when: (iso: string | null) => string): Array<[string, string]> => [['Email', s.email], ['Company', s.company ?? 'none'], ['Account', s.activated_at ? 'open' : 'not opened yet'], ['Last sign-in', when(s.last_sign_in_at) || 'never'], ['Since', when(s.created_at)], ['Projects', String(s.projects)]];
/** What happens, in the order the person meets it. */
export const after = (j: Join & { drop: Side }): string[] => [
  `Everything of ${j.drop.email} moves to ${j.keep.email}, with its conversation in the inbox.`,
  `${j.drop.email} is signed out everywhere. That address opens the kept account only after the client presses the link we send to it.`,
  j.no_marketing ? 'One of the two addresses said no to marketing email, so neither gets any.' : 'A yes to marketing email stays with the address that gave it. It is not carried over.',
  'The client gets an email at both addresses.', 'This cannot be undone.'];
export const SURE = 'Both accounts are of the same person';
export const NOT_SAME = 'The two names differ. Be sure that it is the same person: the kept account reads everything of the other one.';
export const SUGGEST = 'Another account has the same name and company.';
/** The page of a pair, or of one account whose other half is still to be found. */
export const joinUrl = (keep: string, drop?: string | null): string => `/admin/clients/${keep}/join${drop ? `?with=${drop}` : ''}`;
