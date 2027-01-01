// The Agents page as a view document (REQ-050, REQ-094): the same words and buttons as the kit's website panel. Pure, so node --test reads it.
import { SOURCE_WORDS, STATUS_WORDS, agentState, changeRows, type AgentItem, type AgentOverview, type AgentRole } from '@almash/kit/agents';
import type { Act, Block, ViewDoc } from '@almash/kit/native-app/view';
import { shortWhen as when } from '../../lib/dates.ts';

const button = (action: string, label: string, params: Act['params']): Block => ({ t: 'button', label, act: { act: `agent_${action}`, label, params }, kind: 'quiet' });
export function agentsDoc(d: AgentOverview, path: '/admin/agents' | '/staff/agents'): ViewDoc {
  const on = d.roles.filter((r) => r.enabled), label = (role: string) => d.roles.find((r) => r.role === role)?.label ?? role;
  const role = (r: AgentRole): Block => ({ t: 'card', blocks: [
    { t: 'h3', text: r.label }, { t: 'badges', items: [{ text: agentState(r), tone: r.enabled && r.academy.trained ? 'ok' : undefined }] },
    { t: 'quiet', text: `Last 7 days: ${r.done_7d} done, ${r.handed_back_7d} given to a person, ${r.failed_7d} failed.${r.waiting !== null ? ` Waiting now: ${r.waiting}.` : ''}${r.preview_only ? ' It prepares changes and never makes them.' : ''}` },
    ...(d.admin && (r.enabled || (r.has_key && r.academy.trained)) ? [button('switch', r.enabled ? 'Switch off' : 'Switch on', { role: r.role, on: String(!r.enabled) })] : []),
    ...(d.admin ? [{ t: 'form', id: `note-${r.role}`, fields: [{ id: 'note', kind: 'long', label: `Extra instructions for the ${r.label} agent`, value: r.note ?? '' }], submit: { act: 'agent_note', label: 'Save', params: { role: r.role } } } as Block] : []),
    ...(r.lessons?.length ? [{ t: 'quiet', text: `Learned from your team: ${r.lessons.length}` } as Block, ...r.lessons.flatMap((l): Block[] => [{ t: 'p', text: `${l.lesson} (${when(l.at)})` }, button('forget', 'Remove this rule', { id: l.id })])] : [])] });
  const item = (i: AgentItem): Block => ({ t: 'card', blocks: [
    { t: 'quiet', text: `${i.number}, ${label(i.role)}, ${SOURCE_WORDS[i.source]}${i.asked_by ? ` (${i.asked_by})` : ''}, ${when(i.finished_at ?? i.created_at)}` },
    { t: 'h3', text: i.title }, { t: 'badges', items: [{ text: STATUS_WORDS[i.status], tone: i.status === 'done' ? 'ok' : i.status === 'failed' || i.status === 'handed_back' ? 'bad' : undefined }] },
    ...(i.outcome ? [{ t: 'p', text: i.outcome } as Block] : []),
    ...(i.calls?.length ? [{ t: 'bullets', items: i.calls.map((c) => `${c.tool.replace(/_/g, ' ')}: ${c.state}`) } as Block] : []),
    ...(i.status === 'queued' || i.status === 'running' ? [button('cancel', 'Cancel', { id: i.id })] : []),
    ...(d.admin && (i.status === 'failed' || i.status === 'handed_back') ? [button('retry', 'Run again', { id: i.id })] : [])] });
  return { title: 'Agents', path, live: 60, blocks: [
    { t: 'quiet', text: 'Each agent works in one staff role. It answers from our records, previews every change first, and gives a person anything about money, access or an upset customer.' },
    ...(on.length ? [{ t: 'form', id: 'agent-ask', fields: [{ id: 'role', kind: 'select', label: 'Agent', value: on[0]!.role, options: on.map((r) => ({ value: r.role, label: r.label })) },
      { id: 'title', kind: 'text', label: 'What should it do', required: true }, { id: 'detail', kind: 'long', label: 'Details (optional)' }], submit: { act: 'agent_ask', label: 'Ask', kind: 'primary' } } as Block]
      : [{ t: 'note', tone: 'accent', text: `No agent is switched on. ${d.admin ? 'Switch one on below when it has passed its academy.' : 'An Admin switches them on.'}` } as Block]),
    ...d.roles.map(role), { t: 'h2', text: d.admin ? 'What the agents did' : 'Your requests' },
    ...(d.items.length ? d.items.map(item) : [{ t: 'quiet', text: 'Nothing yet.' } as Block]),
    ...(d.admin ? [{ t: 'h2', text: 'What the agents changed' } as Block, ...(d.did?.length ? changeRows(d).map((c): Block => ({ t: 'card', blocks: [{ t: 'quiet', text: c.meta }, { t: 'h3', text: `${c.what}${c.label ? `: ${c.label}` : ''}` }, ...c.lines.map((x): Block => ({ t: 'p', text: x })),
      ...(c.end ? [{ t: 'quiet', text: c.end } as Block] : []), ...(c.undo ? [{ t: 'button', label: 'Undo', kind: 'quiet', act: { act: 'agent_undo', label: 'Undo', params: { id: c.id }, confirm: 'Put back what it was before?' } } as Block] : [])] })) : [{ t: 'quiet', text: 'No changes yet.' } as Block])] : [])] };
}
