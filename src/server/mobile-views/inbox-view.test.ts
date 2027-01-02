import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyDoc, inboxDoc, threadDoc } from './inbox-view.ts';

// The inbox in the app (0155): who waits says so, each button names one act, and a role that may only read has none.
const AT = '2027-01-01T15:00:00Z', C = 'lead:00000000-0000-4000-8000-0000000000a1';
const row = { c: C, name: 'Ann Example', words: 'Can you help us launch?', at: AT, channels: ['form', 'text'], waits: true, since: AT, guess: 'Moon Labs', with: null, ours: false };
const list = { rows: [row], counts: { waiting: 1, link: 1 }, more: false };
const thread = { c: C, name: 'Ann Example', waits: true, since: AT, with: null, mine: false, can_link: true, can_take: true, can_done: true, lead: '00000000-0000-4000-8000-0000000000a1', guess: { key: 'k', label: 'Moon Labs' }, card: null,
  lines: [{ channel: 'text', at: AT, sent: false, body: 'Is the page ready?' }], ways: [{ channel: 'email', id: 'x', to: 'ann@example.test' }, { channel: 'text', id: 'text:1', to: null }] };
const acts = (d: { blocks: unknown[] }) => (d.blocks as Array<{ act?: { act: string }; submit?: { act: string } }>).flatMap((b) => (b.act ? [b.act.act] : b.submit ? [b.submit.act] : []));
test('the list says who waits, and that a project message is one', () => {
  const t = JSON.stringify(inboxDoc(list as never, 'waiting', '', 'sales'));
  assert.ok(t.includes('Waits ') && t.includes('Project message') && t.includes('may be Moon Labs') && !t.includes('"Text'), t);
  assert.ok(JSON.stringify(inboxDoc({ ...list, rows: [] } as never, 'aside', '', 'admin')).includes('set aside by mistake'));
  assert.ok(!JSON.stringify(inboxDoc({ ...list, rows: [] } as never, 'aside', '', 'delivery')).includes('set aside by mistake'));
});
test('a conversation: answer, take, no answer needed; who only reads has no button', () => {
  const d = threadDoc(thread as never, 'sales');
  assert.deepEqual(acts(d), ['link', 'unlink', 'answer', 'take', 'done']);
  assert.ok(JSON.stringify(d).includes('ann@example.test') && JSON.stringify(d).includes('Open the lead') && !JSON.stringify(threadDoc(thread as never, 'delivery')).includes('Open the lead'));
  assert.deepEqual(acts(threadDoc({ ...thread, ways: [], can_link: false, can_take: false, can_done: false, guess: null } as never, 'delivery')), []);
  assert.equal(historyDoc([{ at: AT, kind: 'message', channel: 'text', sent: true, title: 'Ready' }] as never).blocks.length, 1);
});
