import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureRows } from './rows.ts';

const form = (o: Record<string, string>) => (k: string) => o[k] ?? '';
test('rows: empty ones and carried ones with no number are skipped, a half written one is kept for the database to refuse', () => {
  const r = figureRows(form({ fig_label_0: 'Members', fig_value_0: ' 1,250 ', fig_unit_0: 'members', fig_source_0: 'Dashboard', fig_id_0: 'x', fig_carried_1: '1', fig_label_1: 'Posts', fig_unit_1: 'posts', fig_source_1: 'Dashboard', fig_label_3: 'Half' }));
  assert.deepEqual(r, [{ id: 'x', label: 'Members', value: '1,250', unit: 'members', source: 'Dashboard' }, { label: 'Half', value: '', unit: '', source: '' }]);
});
