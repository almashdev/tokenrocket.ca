// The page the site sends and the picker the app puts in it, together: the site's suite has both sides' packages.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureForms } from '../../../apps/tokenrocket-native/src/picture-forms.ts';
import { bugReports } from './staff-views.ts';

test('the picture fields of a bug report become one picker, and nothing else of the form is lost', () => {
  const doc = bugReports({ reports: [], counts: {} }, 'open'), flat = JSON.stringify(doc);
  assert.match(flat, /picture_1/);   // an older app still draws these
  const card = pictureForms(doc).blocks.at(-1)!;
  assert.ok(card.t === 'card');
  const at = card.blocks.findIndex((b) => b.t === 'custom' && b.key === 'pictures'), form = card.blocks[at + 1]!;
  assert.ok(at > 0 && form.t === 'form');
  assert.deepEqual(form.fields.map((f) => f.id), ['happened', 'expected', 'steps', 'screen', 'severity']);
  assert.equal(form.submit.act, 'report');
});
