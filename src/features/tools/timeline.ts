// Launch timeline planner (REQ-029): a launch date and the work in scope give dated steps counted back from the launch. Pure.
// Dates are plain days (YYYY-MM-DD) handled in UTC, so no step moves with a clock change.
import { longDate } from '../../lib/dates.ts';

export const SCOPE = [
  ['token', 'Token supply and unlock plan'], ['legal', 'Legal review'], ['audit', 'Contract audit'], ['site', 'Website and docs'],
  ['community', 'Community'], ['creators', 'Creators and partners'], ['quests', 'Quest campaign'], ['after', 'First 90 days after the launch']
] as const;
export type Scope = (typeof SCOPE)[number][0];
/** from: days before (negative) or after the launch the step starts. days: how long it runs. */
interface Template { title: string; from: number; days: number; needs?: Scope }
const T: Template[] = [
  { title: 'Write the brief: goal, audience, budget and who decides', from: -98, days: 7 },
  { title: 'Settle the total supply, each share and the unlock dates', from: -91, days: 14, needs: 'token' },
  { title: 'Have a lawyer review the token and its public pages', from: -91, days: 28, needs: 'legal' },
  { title: 'Open the channels, write the rules and train moderators', from: -84, days: 14, needs: 'community' },
  { title: 'Freeze the contract code for the audit', from: -84, days: 7, needs: 'audit' },
  { title: 'Outside audit of the contract', from: -77, days: 28, needs: 'audit' },
  { title: 'Write, build and test the website and docs', from: -70, days: 28, needs: 'site' },
  { title: 'Grow the community with weekly events', from: -70, days: 70, needs: 'community' },
  { title: 'Shortlist and brief creators and partners', from: -56, days: 14, needs: 'creators' },
  { title: 'Fix what the audit found and have it checked again', from: -49, days: 14, needs: 'audit' },
  { title: 'Agree creators and partners in writing, with paid work labelled', from: -42, days: 14, needs: 'creators' },
  { title: 'Design the quests and the checks against bots', from: -42, days: 14, needs: 'quests' },
  { title: 'Write the campaign plan and the launch day task list', from: -35, days: 7 },
  { title: 'Announce the launch date', from: -28, days: 1 },
  { title: 'Run the quest campaign', from: -28, days: 21, needs: 'quests' },
  { title: 'Creator and partner posts go live', from: -14, days: 21, needs: 'creators' },
  { title: 'Rehearse launch day with every task owner', from: -7, days: 3 },
  { title: 'Launch day', from: 0, days: 1 },
  { title: 'First report: what worked and what changes', from: 14, days: 1 },
  { title: 'Weekly updates, support and events', from: 1, days: 90, needs: 'after' },
  { title: '90 day review', from: 90, days: 1, needs: 'after' }
];
export interface Step { title: string; start: string; end: string; from: number; days: number; late: boolean }
export interface Timeline { launch: string; scope: Scope[]; steps: Step[]; first: string; late: number; earliest: string }
const DAY = 86_400_000;
const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
export const addDays = (day: string, n: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
export const dayText = (day: string): string => longDate(day);
export const readScope = (q: URLSearchParams): Scope[] => { const got = new Set(q.getAll('scope').flatMap((x) => x.split(','))); return SCOPE.map(([id]) => id).filter((id) => got.has(id)); };

/** The plan, or what is wrong in plain words. `today` is the visitor's planning day (the server's Toronto day). */
export function timeline(launch: string, scope: Scope[], today: string): Timeline | { problem: string } {
  if (!isDay(launch)) return { problem: 'Choose a launch date.' };
  if (launch < today) return { problem: 'That date has passed. Choose a launch date from today on.' };
  if (daysBetween(today, launch) > 1095) return { problem: 'Choose a launch date within the next three years.' };
  const steps = T.filter((t) => !t.needs || scope.includes(t.needs)).sort((a, b) => a.from - b.from || a.days - b.days)
    .map((t): Step => ({ title: t.title, start: addDays(launch, t.from), end: addDays(launch, t.from + t.days - 1), from: t.from, days: t.days, late: addDays(launch, t.from) < today }));
  const lead = Math.min(...steps.map((s) => s.from));
  return { launch, scope, steps, first: steps[0]!.start, late: steps.filter((s) => s.late).length, earliest: addDays(today, -lead) };
}
export const stepDates = (s: Pick<Step, 'start' | 'end'>): string => (s.start === s.end ? dayText(s.start) : `${dayText(s.start)} to ${dayText(s.end)}`);
export const timelineText = (t: Timeline): string => [`Launch timeline: ${dayText(t.launch)}`, '', ...t.steps.map((s) => `${stepDates(s)}: ${s.title}`)].join('\n');
