// Launch readiness check (REQ-029): 15 plain questions, a score, and the gaps in the order to fix them. Pure: the page, the
// app view, the enquiry and the unit test share it. The weeks are TokenRocket's own planning estimates and the page says so.
export type Answer = 'yes' | 'partly' | 'no';
export const ANSWERS: Array<[Answer, string]> = [['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No']];
/** weight 3: a launch should wait for it. weeks: the usual time to close the whole gap. */
export interface Question { id: string; group: string; ask: string; fix: string; weight: 1 | 2 | 3; weeks: number }
export const GROUPS = ['Product', 'Community', 'Legal', 'Token', 'Security', 'Marketing', 'Operations'] as const;
export const QUESTIONS: Question[] = [
  { id: 'product', group: 'Product', ask: 'Can people use the product today, or a working test version of it?', fix: 'Finish a version people can use or test', weight: 3, weeks: 8 },
  { id: 'clear', group: 'Product', ask: 'Can a newcomer say what it does after reading your home page?', fix: 'Rewrite the home page until a newcomer can say what it does', weight: 2, weeks: 1 },
  { id: 'roadmap', group: 'Product', ask: 'Is your roadmap written, with dates your team can keep?', fix: 'Write a roadmap with dates the team can keep', weight: 1, weeks: 1 },
  { id: 'community', group: 'Community', ask: 'Do you have a channel where people talk to each other without being prompted?', fix: 'Build one active channel before opening more', weight: 2, weeks: 6 },
  { id: 'safety', group: 'Community', ask: 'Does that channel have rules, moderators and a way to report scams?', fix: 'Write the rules, train moderators and set up scam reports', weight: 2, weeks: 1 },
  { id: 'counsel', group: 'Legal', ask: 'Has a lawyer reviewed the token for the countries you plan to serve?', fix: 'Have a lawyer review the token for each country you serve', weight: 3, weeks: 4 },
  { id: 'entity', group: 'Legal', ask: 'Is there a legal entity that issues the token and signs contracts?', fix: 'Set up the legal entity that issues the token', weight: 3, weeks: 4 },
  { id: 'supply', group: 'Token', ask: 'Are the total supply and the share of each group written and final?', fix: 'Settle the total supply and the share of each group', weight: 3, weeks: 2 },
  { id: 'unlocks', group: 'Token', ask: 'Are the unlock dates for every group written and ready to publish?', fix: 'Write the unlock dates for every group and publish them', weight: 2, weeks: 1 },
  { id: 'audit', group: 'Security', ask: 'Has an outside firm audited the exact contract code you will deploy?', fix: 'Get an outside audit of the exact code, then fix what it finds', weight: 3, weeks: 6 },
  { id: 'keys', group: 'Security', ask: 'Do several people hold the admin keys, with a written plan for an incident?', fix: 'Share the admin keys and write the incident plan', weight: 3, weeks: 1 },
  { id: 'campaign', group: 'Marketing', ask: 'Do you have a dated plan from the announcement to the month after the launch?', fix: 'Write a dated campaign plan', weight: 2, weeks: 2 },
  { id: 'creators', group: 'Marketing', ask: 'Are creators and partners agreed in writing, with paid work labelled as paid?', fix: 'Agree creators and partners in writing, with paid work labelled', weight: 2, weeks: 3 },
  { id: 'owners', group: 'Operations', ask: 'Does every launch day task have one named owner?', fix: 'Name one owner for every launch day task', weight: 2, weeks: 1 },
  { id: 'after', group: 'Operations', ask: 'Is there a plan for support and updates in the first 90 days?', fix: 'Plan support and updates for the first 90 days', weight: 1, weeks: 1 }
];
export interface Gap { id: string; group: string; fix: string; weeks: number; answer: 'partly' | 'no'; blocking: boolean }
export interface Readiness { score: number; verdict: string; gaps: Gap[]; longest: number; total: number }
export const readAnswers = (q: URLSearchParams): Partial<Record<string, Answer>> =>
  Object.fromEntries(QUESTIONS.flatMap(({ id }) => { const v = q.get(id); return ANSWERS.some(([a]) => a === v) ? [[id, v as Answer]] : []; }));
export const unanswered = (a: Partial<Record<string, Answer>>): Question[] => QUESTIONS.filter((x) => !a[x.id]);

/** The result, or null while a question is open. "Partly" counts half and costs half the time (rounded up to a week). */
export function readiness(a: Partial<Record<string, Answer>>): Readiness | null {
  if (unanswered(a).length) return null;
  const all = QUESTIONS.reduce((n, x) => n + x.weight, 0);
  const got = QUESTIONS.reduce((n, x) => n + x.weight * (a[x.id] === 'yes' ? 1 : a[x.id] === 'partly' ? 0.5 : 0), 0);
  const gaps = QUESTIONS.filter((x) => a[x.id] !== 'yes')
    .map((x) => ({ q: x, half: a[x.id] === 'partly' }))
    .sort((x, y) => (y.q.weight * (y.half ? 0.5 : 1) - x.q.weight * (x.half ? 0.5 : 1)) || y.q.weeks - x.q.weeks)
    .map(({ q, half }): Gap => ({ id: q.id, group: q.group, fix: q.fix, weeks: half ? Math.ceil(q.weeks / 2) : q.weeks, answer: half ? 'partly' : 'no', blocking: q.weight === 3 }));
  const score = Math.floor((got / all) * 100);
  const blocking = gaps.some((g) => g.blocking);
  const verdict = !gaps.length ? 'Every item is in place. Set the date and rehearse launch day.'
    : blocking ? 'Do not announce a date yet. Close the items marked "Before a date" first.'
      : score >= 85 ? 'Nearly ready. Close the last gaps while you prepare the announcement.' : 'The basics are in place. Close these gaps before you announce.';
  return { score, verdict, gaps, longest: Math.max(0, ...gaps.map((g) => g.weeks)), total: gaps.reduce((n, g) => n + g.weeks, 0) };
}
export const weeksText = (n: number): string => `${n} week${n === 1 ? '' : 's'}`;
