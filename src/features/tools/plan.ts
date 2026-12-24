import { ANSWERS, QUESTIONS, readAnswers, readiness, weeksText } from './readiness.ts';
import { SCOPE, dayText, readScope, stepDates, timeline } from './timeline.ts';
import { num, pctText, readGroups, shareOf, unlock } from './unlock.ts';

// "Send this plan to TokenRocket": the enquiry carries only the tool and its inputs. The readable lines are worked out here, on
// the server, from those inputs, so a visitor can never write their own text as a tool's result.
export const TOOLS = [
  { slug: 'launch-readiness', name: 'Launch readiness check', blurb: '15 plain questions. You get a score, the gaps in the order to fix them, and the weeks each one takes.' },
  { slug: 'launch-timeline', name: 'Launch timeline planner', blurb: 'Pick a launch date and the work in scope. You get dated steps, a warning when the date is too close, and a calendar file.' },
  { slug: 'unlock-schedule', name: 'Token unlock schedule planner', blurb: 'Enter the supply and each group. You get the month by month unlocked amount as a chart, a table and a CSV file.' }
] as const;
export type Tool = (typeof TOOLS)[number]['slug'];
export interface Plan { tool: Tool; title: string; lines: string[]; query: string }
export const isTool = (s: unknown): s is Tool => TOOLS.some((t) => t.slug === s);
export const today = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' });
export const toolPath = (tool: Tool, query = ''): string => `/tools/${tool}${query ? `?${query}` : ''}`;
export const sendPath = (p: Pick<Plan, 'tool' | 'query'>): string => `/contact?${new URLSearchParams({ plan: p.tool, inputs: p.query })}`;
export const toParams = (sp: Record<string, string | string[] | undefined>): URLSearchParams => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp).slice(0, 80)) for (const x of Array.isArray(v) ? v.slice(0, 12) : v === undefined ? [] : [v]) q.append(k, x.slice(0, 200));
  return q;
};
const kept = (pairs: Array<[string, string]>): string => new URLSearchParams(pairs.filter(([, v]) => v !== '')).toString();

/** The tool's result for these inputs, or null when they do not make one. Unknown inputs are dropped from the kept query. */
export function planFrom(tool: unknown, inputs: unknown, day: string = today()): Plan | null {
  if (!isTool(tool) || typeof inputs !== 'string' || inputs.length > 8000) return null;
  const q = new URLSearchParams(inputs);
  if (tool === 'launch-readiness') {
    const a = readAnswers(q), r = readiness(a);
    if (!r) return null;
    return { tool, title: `Launch readiness check: ${r.score} of 100`, query: kept(QUESTIONS.map((x) => [x.id, a[x.id]!])),
      lines: [r.verdict, ...r.gaps.map((g, i) => `${i + 1}. ${g.group}: ${g.fix} (${ANSWERS.find(([x]) => x === g.answer)![1].toLowerCase()} today, about ${weeksText(g.weeks)})`)] };
  }
  if (tool === 'launch-timeline') {
    const t = timeline(q.get('date') ?? '', readScope(q), day);
    if ('problem' in t) return null;
    return { tool, title: `Launch timeline: ${dayText(t.launch)}`, query: kept([['date', t.launch], ...t.scope.map((s): [string, string] => ['scope', s])]),
      lines: [`In scope: ${t.scope.length ? SCOPE.filter(([id]) => t.scope.includes(id)).map(([, l]) => l).join(', ') : 'the core steps only'}`, ...(t.late ? [`Too close: ${t.late} of ${t.steps.length} steps should have started already`] : []), ...t.steps.map((s) => `${stepDates(s)}: ${s.title}`)] };
  }
  const input = readGroups(q), supply = (q.get('supply') ?? '').slice(0, 24), u = unlock(supply, input);
  if ('problems' in u) return null;
  const marks = [0, 6, 12, 24, 36, 48, u.last].filter((m, i, l) => m <= u.last && l.indexOf(m) === i);
  return { tool, title: `Token unlock schedule: ${num(u.supply)} tokens over ${u.last} months`,
    query: kept([['supply', u.supply.toString()], ...input.flatMap((g, i): Array<[string, string]> => [[`n${i + 1}`, g.name], [`p${i + 1}`, g.percent], [`u${i + 1}`, g.start], [`c${i + 1}`, g.cliff], [`m${i + 1}`, g.months]])]),
    lines: [...u.groups.map((g) => `${g.name}: ${pctText(g.bp)} percent, ${pctText(g.startBp)} percent of it at the start, cliff ${g.cliff} months, then ${g.months} months`), ...marks.map((m) => `Month ${m}: ${shareOf(u.rows[m]!.total, u.supply)} of the supply unlocked`)] };
}
/** The plan a form body names ({tool, query}), worked out again here. */
export const planOf = (x: unknown): Plan | null => { const o = x && typeof x === 'object' ? (x as { tool?: unknown; query?: unknown }) : {}; return planFrom(o.tool, o.query); };
