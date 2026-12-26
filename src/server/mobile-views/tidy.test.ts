import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateWords } from '../../lib/dates.ts';
import { joins, tidyDoc } from './tidy.ts';

test('stored dates in words, addresses and hashes untouched', () => {
  assert.equal(dateWords('Due 2026-12-24. Reminders 1'), 'Due December 24, 2026. Reminders 1');
  assert.equal(dateWords('2026-12'), 'December 2026');
  for (const s of ['/account/reports?week=2026-12-21', '2026-12-24T10:00:00Z', 'TR-2026-12-24x', '/a/2026-12-24', 'version 2026-11-15.2']) assert.equal(dateWords(s), s);
});
test('joins', () => {
  assert.equal(joins('Always on.. Urgent'), 'Always on. Urgent'); assert.equal(joins('Claim it in Leads., Dec 24'), 'Claim it in Leads, Dec 24');
  for (const s of ['Dec 24, 3:05 p.m., Sam', 'Wait...', 'Acme Inc., Open pool']) assert.equal(joins(s), s);
});
test('plain lines become bullets, rows stay rows, form values stay stored', () => {
  const d = tidyDoc({ title: 'T', blocks: [{ t: 'list', items: [{ id: '1', title: 'A long line' }] }, { t: 'card', blocks: [{ t: 'list', items: [{ id: '1', title: 'x', to: '/y' }] }] }, { t: 'list', items: [], empty: 'None' },
    { t: 'form', id: 'f', fields: [{ id: 'from', kind: 'date', label: 'From', value: '2026-12-01' }], submit: { act: 'a', label: 'Go' } }] }, { dates: true });
  assert.deepEqual(d.blocks[0], { t: 'bullets', items: ['A long line'] });
  assert.equal(d.blocks[1]!.t === 'card' && d.blocks[1]!.blocks[0]!.t, 'list'); assert.equal(d.blocks[2]!.t, 'list');
  assert.ok(JSON.stringify(d.blocks[3]).includes('2026-12-01'));
});
