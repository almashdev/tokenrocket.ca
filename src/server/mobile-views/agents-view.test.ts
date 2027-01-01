import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { AgentOverview } from '@almash/kit/agents';
import type { Block } from '@almash/kit/native-app/view';
import { pagesFor } from '../../features/portal/menu.ts';
import { agentsDoc } from './agents-view.ts';

const role = { role: 'sales', label: 'Sales', enabled: false, has_key: true, preview_only: false, note: null, tools: 27, waiting: 2, academy: { sections: 7, passed: 7, trained: true }, done_7d: 0, handed_back_7d: 0, failed_7d: 0 };
const item = { id: '00000000-0000-4000-8000-0000000000a1', number: 'AG-1', role: 'sales', source: 'staff' as const, title: 'Find the enquiry', status: 'handed_back' as const, outcome: 'Needs a person.', created_at: '2026-12-01T15:00:00Z', finished_at: null, asked_by: 'Sam', calls: null };
const flat = (bs: Block[]): Block[] => bs.flatMap((b) => (b.t === 'card' ? [b, ...flat(b.blocks)] : [b]));
const acts = (d: AgentOverview, path: '/admin/agents' | '/staff/agents') => flat(agentsDoc(d, path).blocks).flatMap((b) => (b.t === 'button' && b.act ? [b.act.act] : b.t === 'form' ? [b.submit.act] : []));

test('agents: an Admin switches, instructs and runs again; staff only ask and cancel', () => {
  assert.deepEqual(acts({ admin: true, roles: [role], items: [item] }, '/admin/agents'), ['agent_switch', 'agent_note', 'agent_retry']);
  const taught = agentsDoc({ admin: true, roles: [{ ...role, lessons: [{ id: 'l1', lesson: 'Say which form to fill in.', at: '2027-01-01T15:00:00Z' }] }], items: [] }, '/admin/agents');
  assert.match(JSON.stringify(taught), /Say which form to fill in.*agent_forget/, 'an Admin reads and removes what an agent learned');
  const did = { id: '12', at: '2026-12-24T15:00:00Z', number: 'AG-1', role: 'sales', tool: 'lead_lost', label: 'Sam', path: null, before: { status: 'new' }, after: { status: 'lost' }, why: null, undone: null };
  assert.deepEqual(acts({ admin: true, roles: [], items: [], did: [did, { ...did, id: '13', why: 'Already sent' }] }, '/admin/agents'), ['agent_undo'], 'an undo only where there is one');
  assert.deepEqual(acts({ admin: false, roles: [], items: [], did: [did] }, '/staff/agents'), []);
  assert.deepEqual(acts({ admin: false, roles: [{ ...role, enabled: true }], items: [{ ...item, status: 'queued' }] }, '/staff/agents'), ['agent_ask', 'agent_cancel']);
  assert.ok(!acts({ admin: true, roles: [{ ...role, has_key: false }], items: [] }, '/admin/agents').includes('agent_switch'), 'no switch before the key and the academy');
});
test('agents: every role has a menu entry, and the website keeps one shared page', () => {
  for (const r of ['sales', 'delivery', 'finance', 'admin']) assert.deepEqual(pagesFor(r).filter((i) => i.label === 'Agents').map((i) => i.href), [r === 'admin' ? '/admin/agents' : '/staff/agents']);
  for (const p of ['admin', 'staff']) assert.ok(readFileSync(new URL(`../../app/${p}/agents/page.tsx`, import.meta.url), 'utf8').includes('AgentsPage'));
});
