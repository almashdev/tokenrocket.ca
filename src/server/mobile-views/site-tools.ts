// The free planning tools as app views (REQ-029): the same rules and words as the website's /tools pages. Pure: no database.
// A form's act answers with `to`: the tool's own address with the inputs in it, so a result can be shared and reopened.
import type { ActResult, Block, ViewDoc } from '@almash/kit/native-app/view';
import { COPY, TOOLS_LEAD } from '../../features/tools/copy.ts';
import { TOOLS, planFrom, sendPath, today, toolPath, type Tool } from '../../features/tools/plan.ts';
import { ANSWERS, QUESTIONS, readAnswers, readiness, unanswered, weeksText } from '../../features/tools/readiness.ts';
import { SCOPE, dayText, readScope, stepDates, timeline } from '../../features/tools/timeline.ts';
import { num, readGroups, shareOf, unlock } from '../../features/tools/unlock.ts';
import { PULL, serviceBar } from './site-pages.ts';
import type { ServiceRef } from '../../features/site/services.ts';

const FORM_GROUPS = 6;
export const toolsDoc = (services: readonly ServiceRef[]): ViewDoc => ({ title: 'Free planning tools', path: '/tools', pull: PULL, blocks: [
  { t: 'badges', items: [{ text: 'Free tools' }] }, { t: 'p', text: TOOLS_LEAD },
  ...TOOLS.map((t): Block => ({ t: 'card', to: toolPath(t.slug), blocks: [{ t: 'h3', text: t.name }, { t: 'quiet', text: t.blurb }] })),
  { t: 'button', label: 'Start a project', to: '/contact', kind: 'primary' }, ...serviceBar(services)] });

function result(tool: Tool, q: URLSearchParams): Block[] {
  const day = today(), plan = planFrom(tool, q.toString(), day);
  const warn = (items: string[]): Block[] => [{ t: 'note', tone: 'warn', text: items.join('\n') }];
  if (![...q.keys()].length) return [];
  const send: Block[] = plan ? [{ t: 'button', label: 'Send this plan to TokenRocket', to: sendPath(plan), kind: 'primary' }] : [];
  if (tool === 'launch-readiness') {
    const a = readAnswers(q), r = readiness(a);
    if (!r) return warn(unanswered(a).map((x) => `Answer this one: ${x.ask}`));
    return [{ t: 'stats', items: [{ label: 'Your score', value: String(r.score), unit: 'of 100' }, { label: 'Longest gap', value: weeksText(r.longest) }] }, { t: 'p', text: r.verdict },
      ...(r.gaps.length ? [{ t: 'h2', text: 'What to fix, in this order' } as Block, { t: 'steps', items: r.gaps.map((g) => ({ title: g.fix, text: `${g.blocking ? 'Before a date. ' : ''}${g.group}, ${g.answer === 'partly' ? 'partly done' : 'not started'}, about ${weeksText(g.weeks)}` })) } as Block] : []), ...send];
  }
  if (tool === 'launch-timeline') {
    const t = timeline(q.get('date') ?? '', readScope(q), day);
    if ('problem' in t) return warn([t.problem]);
    return [{ t: 'h2', text: `Launch on ${dayText(t.launch)}` },
      ...(t.late ? warn([`This date is too close. ${t.late} of ${t.steps.length} steps should have started already. The first date that fits is ${dayText(t.earliest)}.`]) : []),
      { t: 'timeline', items: t.steps.map((s) => ({ when: stepDates(s), title: s.title, ...(s.late ? { sub: 'Late' } : {}) })) },
      { t: 'button', label: 'Add to my calendar (.ics)', act: { act: 'file', label: 'Add to my calendar (.ics)', params: { query: plan?.query ?? '' } } }, ...send];
  }
  const u = unlock(q.get('supply') ?? '', readGroups(q));
  if ('problems' in u) return warn(u.problems);
  const marks = u.rows.filter((r) => u.last <= 24 || r.month % 6 === 0 || r.month === u.last);
  return [{ t: 'h2', text: 'Your unlock schedule' }, { t: 'bars', max: 100, items: marks.map((r) => ({ label: r.month ? `Month ${r.month}` : 'Start', value: Number((r.total * 100n) / u.supply), text: shareOf(r.total, u.supply) })) },
    { t: 'table', head: ['Month', 'This month', 'In all'], right: [1, 2], rows: u.rows.map((r) => [r.month ? String(r.month) : 'Start', num(r.added), num(r.total)]) },
    { t: 'button', label: 'Download CSV', act: { act: 'file', label: 'Download CSV', params: { query: plan?.query ?? '' } } }, ...send];
}
function form(tool: Tool, q: URLSearchParams): Block {
  if (tool === 'launch-readiness') { const a = readAnswers(q); return { t: 'form', id: tool, submit: { act: 'check', label: 'Show my score' }, fields: QUESTIONS.map((x) => ({ id: x.id, kind: 'select', label: x.ask, value: a[x.id] ?? '', required: true, options: ANSWERS.map(([value, label]) => ({ value, label })) })) }; }
  if (tool === 'launch-timeline') { const s = q.has('date') ? readScope(q) : SCOPE.map(([id]) => id); return { t: 'form', id: tool, submit: { act: 'check', label: 'Show my timeline' }, fields: [{ id: 'date', kind: 'date', label: 'Launch date', value: q.get('date') ?? '', required: true }, ...SCOPE.map(([id, label]) => ({ id: `scope:${id}`, kind: 'switch' as const, label, value: s.includes(id) }))] }; }
  const g = readGroups(q);
  return { t: 'form', id: tool, submit: { act: 'check', label: 'Show my schedule' }, fields: [{ id: 'supply', kind: 'number', label: 'Total supply (tokens)', value: q.get('supply') ?? '', required: true },
    ...Array.from({ length: Math.max(FORM_GROUPS, g.length) }, (_, i) => i).flatMap((i) => [
      { id: `n${i + 1}`, kind: 'text' as const, label: `Group ${i + 1}: name`, value: g[i]?.name ?? '' }, { id: `p${i + 1}`, kind: 'number' as const, label: `Group ${i + 1}: percent of supply`, value: g[i]?.percent ?? '' },
      { id: `u${i + 1}`, kind: 'number' as const, label: `Group ${i + 1}: percent at start`, value: g[i]?.start ?? '' }, { id: `c${i + 1}`, kind: 'number' as const, label: `Group ${i + 1}: cliff, months`, value: g[i]?.cliff ?? '' },
      { id: `m${i + 1}`, kind: 'number' as const, label: `Group ${i + 1}: unlocks over, months`, value: g[i]?.months ?? '' }])] };
}
export function toolDoc(tool: Tool, q: URLSearchParams, services: readonly ServiceRef[]): ViewDoc {
  const c = COPY[tool];
  return { title: c.title, path: toolPath(tool), pull: PULL, blocks: [{ t: 'badges', items: [{ text: 'Free tool' }] }, { t: 'p', text: c.lead }, ...result(tool, q), form(tool, q),
    { t: 'h2', text: 'How it works' }, ...c.method.map((text): Block => ({ t: 'p', text })), { t: 'h2', text: 'Questions about this tool' }, { t: 'faq', items: c.faq },
    { t: 'chips', items: TOOLS.filter((t) => t.slug !== tool).map((t) => ({ label: t.name, to: toolPath(t.slug) })) },
    ...serviceBar(services)] };
}
/** A form's values as the website's own query string: switches named scope:<id> become scope=<id>. */
export function toolQuery(body: Record<string, unknown>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(body)) if (k.startsWith('scope:')) { if (v === true) q.append('scope', k.slice(6)); } else if (/^([a-z]{4,12}|[npucm]\d{1,2})$/.test(k) && k !== 'install' && k !== 'path' && (typeof v === 'string' || typeof v === 'number') && String(v).trim()) q.append(k, String(v).trim().slice(0, 200));
  return q.toString();
}
const FILES: Partial<Record<Tool, { path: string; name: string; mime: string }>> = { 'launch-timeline': { path: '/calendar', name: 'launch-timeline.ics', mime: 'text/calendar' }, 'unlock-schedule': { path: '/csv', name: 'unlock-schedule.csv', mime: 'text/csv' } };
export function toolActions(tool: Tool, origin: string): Record<string, (c: { body: Record<string, unknown> }) => Promise<ActResult>> {
  const f = FILES[tool];
  return { check: async (c) => ({ to: `${toolPath(tool)}?${toolQuery(c.body)}` }),
    ...(f ? { file: async (c: { body: Record<string, unknown> }) => { const p = planFrom(tool, c.body.query); return p ? { file: { url: `${origin}${toolPath(tool)}${f.path}?${p.query}`, name: f.name, mime: f.mime } } : { message: 'Fill in the form first.' }; } } : {}) };
}
