// The Agents page as a view document (REQ-050, REQ-094): the same words and buttons as the kit's website panel. Pure, so node --test reads it.
import { SOURCE_WORDS, STATUS_WORDS, agentName, agentState, changeRows, desksOf, knownParts, type AgentItem, type AgentKnowledge, type AgentOverview, type AgentRole, type KnownLine } from '@almash/kit/agents';
import type { Act, Block, ViewDoc } from '@almash/kit/native-app/view';
import { shortWhen as when } from '../../lib/dates.ts';

const button = (action: string, label: string, params: Act['params']): Block => ({ t: 'button', label, act: { act: `agent_${action}`, label, params }, kind: 'quiet' });
/** The list of what we tell customers: two answers that differ, what waits for a Yes, the lines in use, what was taken away, and a form for an own line. */
function knownBlocks(k: AgentKnowledge): Block[] {
  const { differ, asks, topics, off } = knownParts(k);
  const line = (r: KnownLine, ...buttons: Block[]): Block => ({ t: 'card', blocks: [{ t: 'h3', text: r.ask }, { t: 'p', text: r.answer }, ...(r.instead_of ? [{ t: 'quiet', text: `In use now: ${r.instead_of}` } as Block] : []), ...buttons] });
  return [{ t: 'h2', text: 'What we tell customers' },
    ...differ.map((r) => line(r, button('know_on', 'Use the new answer', { id: r.id }), button('know_off', 'Keep the one in use', { id: r.id }))),
    ...(asks.length ? [{ t: 'quiet', text: 'May the website say these too?' } as Block, ...asks.map((r) => line(r, button('know_on', 'Yes', { id: r.id }), button('know_off', 'No, take it away', { id: r.id })))] : []),
    ...topics.flatMap(([topic, rows]): Block[] => { const own = rows.filter((r) => !r.asks); return own.length ? [{ t: 'quiet', text: topic }, ...own.map((r) => line(r, { t: 'quiet', text: `For the agents${r.website ? ' and the website' : ' only'}` }, button('know_off', 'Take away', { id: r.id })))] : []; }),
    ...(off.length ? [{ t: 'quiet', text: `Taken away: ${off.length}` } as Block, ...off.map((r) => line(r, button('know_on', 'Put it back', { id: r.id })))] : []),
    { t: 'form', id: 'know-add', fields: [{ id: 'topic', kind: 'text', label: 'Topic', required: true }, { id: 'ask', kind: 'text', label: 'What a customer asks', required: true }, { id: 'answer', kind: 'long', label: 'What we answer', required: true },
      { id: 'website', kind: 'select', label: 'Who may say it', value: '', options: [{ value: '', label: 'The agents only' }, { value: 'yes', label: 'The agents and the website' }] }], submit: { act: 'agent_know_add', label: 'Add' } }];
}
export function agentsDoc(d: AgentOverview, path: '/admin/agents' | '/staff/agents'): ViewDoc {
  const on = d.roles.filter((r) => r.enabled).flatMap(desksOf), label = (role: string) => agentName(d.roles, role);
  const role = (r: AgentRole): Block => ({ t: 'card', blocks: [
    { t: 'h3', text: r.name ? `${r.name}, ${r.label}` : r.label }, { t: 'badges', items: [{ text: agentState(r), tone: r.enabled && r.academy.trained ? 'ok' : undefined }] },
    { t: 'quiet', text: `Last 7 days: ${r.done_7d} done, ${r.handed_back_7d} given to a person, ${r.failed_7d} failed.${r.waiting !== null ? ` Waiting now: ${r.waiting}.` : ''}${r.preview_only ? ' It prepares changes and never makes them.' : ''}` },
    ...(desksOf(r).length > 1 ? [{ t: 'bullets', items: desksOf(r).map((k) => `${k.label}: ${k.academy.trained ? '' : `in training, ${k.academy.passed} of ${k.academy.sections} sections. `}${k.done_7d} done, ${k.handed_back_7d} given to a person.${k.waiting ? ` Waiting now: ${k.waiting}.` : ''}${k.preview_only ? ' Some changes it only prepares.' : ''}`) } as Block] : []),
    ...(d.admin && (r.enabled || (r.has_key && r.academy.trained)) ? [button('switch', r.enabled ? 'Switch off' : 'Switch on', { role: r.role, on: String(!r.enabled) })] : []),
    ...desksOf(r).flatMap((k): Block[] => [...(d.admin ? [{ t: 'form', id: `note-${k.role}`, fields: [{ id: 'note', kind: 'long', label: `Extra instructions for the ${k.label} ${k.role === r.role ? 'agent' : 'desk'}`, value: k.note ?? '' }], submit: { act: 'agent_note', label: 'Save', params: { role: k.role } } } as Block] : []),
    ...(k.lessons?.length ? [{ t: 'quiet', text: `Learned from your team: ${k.lessons.length}` } as Block, ...k.lessons.flatMap((l): Block[] => [{ t: 'p', text: `${l.lesson} (${when(l.at)})` }, button('forget', 'Remove this rule', { id: l.id })])] : [])])] });
  const item = (i: AgentItem): Block => ({ t: 'card', blocks: [
    { t: 'quiet', text: `${i.number}, ${label(i.role)}, ${SOURCE_WORDS[i.source]}${i.asked_by ? ` (${i.asked_by})` : ''}, ${when(i.finished_at ?? i.created_at)}` },
    { t: 'h3', text: i.title }, { t: 'badges', items: [{ text: STATUS_WORDS[i.status], tone: i.status === 'done' ? 'ok' : i.status === 'failed' || i.status === 'handed_back' ? 'bad' : undefined }] },
    ...(i.outcome ? [{ t: 'p', text: i.outcome } as Block] : []),
    ...(i.calls?.length ? [{ t: 'bullets', items: i.calls.map((c) => `${c.tool.replace(/_/g, ' ')}: ${c.state}`) } as Block] : []),
    ...(i.status === 'queued' || i.status === 'running' ? [button('cancel', 'Cancel', { id: i.id })] : []),
    ...(d.admin && (i.status === 'failed' || i.status === 'handed_back') ? [button('retry', 'Run again', { id: i.id })] : [])] });
  return { title: 'Agents', path, live: 60, blocks: [
    { t: 'quiet', text: 'Each agent looks after one part of our work. It answers from our records, previews every change first, and gives a person anything about money, access or an upset customer.' },
    ...(on.length ? [{ t: 'form', id: 'agent-ask', fields: [{ id: 'role', kind: 'select', label: 'Agent', value: on[0]!.role, options: on.map((r) => ({ value: r.role, label: label(r.role) })) },
      { id: 'title', kind: 'text', label: 'What should it do', required: true }, { id: 'detail', kind: 'long', label: 'Details (optional)' }], submit: { act: 'agent_ask', label: 'Ask', kind: 'primary' } } as Block]
      : [{ t: 'note', tone: 'accent', text: `No agent is switched on. ${d.admin ? 'Switch one on below when it has passed its academy.' : 'An Admin switches them on.'}` } as Block]),
    ...d.roles.map(role), { t: 'h2', text: d.admin ? 'What the agents did' : 'Your requests' },
    ...(d.items.length ? d.items.map(item) : [{ t: 'quiet', text: 'Nothing yet.' } as Block]),
    ...(d.knowledge ? knownBlocks(d.knowledge) : []),
    ...(d.admin ? [{ t: 'h2', text: 'What the agents changed' } as Block, ...(d.did?.length ? changeRows(d).map((c): Block => ({ t: 'card', blocks: [{ t: 'quiet', text: c.meta }, { t: 'h3', text: `${c.what}${c.label ? `: ${c.label}` : ''}` }, ...c.lines.map((x): Block => ({ t: 'p', text: x })),
      ...(c.end ? [{ t: 'quiet', text: c.end } as Block] : []), ...(c.undo ? [{ t: 'button', label: 'Undo', kind: 'quiet', act: { act: 'agent_undo', label: 'Undo', params: { id: c.id }, confirm: 'Put back what it was before?' } } as Block] : [])] })) : [{ t: 'quiet', text: 'No changes yet.' } as Block])] : [])] };
}
