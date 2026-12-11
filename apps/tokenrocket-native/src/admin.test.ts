import assert from 'node:assert/strict';
import { test } from 'node:test';
import { charts, share, wholes } from './screens/AdminChartData.ts';
import { matches } from './routes.ts';
import type { Block } from '@almash/kit/native-app/view';

const bar: Block = { t: 'list', title: 'On time', items: [{ id: 'bar:0', title: 'A', trailing: '80', badge: { text: 'ok', tone: 'ok' } }, { id: 'bar:1', title: 'B', trailing: '40' }], empty: '' };
test('chart blocks are found by item id, other lists are left alone', () => {
  const c = charts([{ t: 'h2', text: 'x' }, bar, { t: 'list', items: [{ id: 'x', title: 'plain' }], empty: '' }, { t: 'list', items: [], empty: '' }]);
  assert.equal(c.length, 1);
  assert.deepEqual([c[0]!.kind, c[0]!.max, c[0]!.points.map((p) => [p.label, p.value, p.tone])], ['bar', 80, [['A', 80, 'ok'], ['B', 40, 'accent']]]);
});
test('bar shares and split shares', () => {
  assert.equal(share(0, 10), 0); assert.equal(share(1, 1000), 0.03); assert.equal(share(5, 10), 0.5); assert.equal(share(20, 10), 1);
  assert.deepEqual(wholes([{ label: 'a', value: 1, tone: 'ok' }, { label: 'b', value: 3, tone: 'bad' }]), [0.25, 0.75]);
  assert.deepEqual(wholes([{ label: 'a', value: 0, tone: 'ok' }]), [0]);
});
test('admin routes resolve to the screens', async () => {
  assert.equal(matches('/admin/bug-reports/:id', '/admin/bug-reports/abc'), true);
  assert.equal(matches('/admin/hub/:group', '/admin/hub/money'), true);
});
