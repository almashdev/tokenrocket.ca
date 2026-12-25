import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureForms } from './picture-forms.ts';
import { bugReports } from '../../../src/server/mobile-views/staff-views.ts';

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
test('the photo form becomes the picker; a PDF form stays', () => {
  const file = { id: 'file', kind: 'file' as const, label: 'File', accept: 'image/*', maxBytes: 1 };
  const d = pictureForms({ title: 'T', blocks: [{ t: 'form', id: 'photo', fields: [file], submit: { act: 'photo', label: 'Save' } }, { t: 'form', id: 'doc', fields: [file], submit: { act: 'doc-new', label: 'Save' } }] });
  assert.deepEqual(d.blocks.map((b) => (b.t === 'custom' ? b.key : b.t)), ['photo', 'form']);
});
