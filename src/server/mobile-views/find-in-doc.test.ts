import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ViewDoc } from '@almash/kit/native-app/view';
import { findInDoc } from './find-in-doc.ts';

const doc: ViewDoc = { title: 'Leads', blocks: [
  { t: 'chips', items: [{ label: 'All', to: '/x' }] },
  { t: 'card', blocks: [{ t: 'h3', text: 'Comet' }, { t: 'kv', rows: [['Owner', 'Sam Lee']] }] },
  { t: 'card', blocks: [{ t: 'h3', text: 'Nebula' }] },
  { t: 'list', title: 'Rows', items: [{ id: '1', title: 'Comet invoice', trailing: 'paid' }, { id: '2', title: 'Other' }] },
  { t: 'card', blocks: [{ t: 'h2', text: 'Open' }, { t: 'list', items: [{ id: '3', title: 'comet two' }, { id: '4', title: 'No' }] }] }] };
test('no words: the page as it is, with its search bar', () => { const d = findInDoc(doc, '  '); assert.equal(d.search, true); assert.deepEqual(d.blocks, doc.blocks); });
test('rows and cards that hold every word stay, the tabs stay, the rest goes', () => {
  const d = findInDoc(doc, 'COMET');
  assert.deepEqual(d.blocks.map((b) => b.t), ['quiet', 'chips', 'card', 'list', 'card']);
  assert.deepEqual(d.blocks[3]!.t === 'list' && d.blocks[3]!.items.map((x) => x.id), ['1']);
  assert.equal(findInDoc(doc, 'comet lee').blocks.length, 3);
});
test('nothing found says so in plain words', () => { const b = findInDoc(doc, 'zebra').blocks; assert.ok(b[0]!.t === 'quiet' && b[0]!.text.startsWith('Nothing here matches "zebra"')); assert.equal(b.length, 2); });
