import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureForms } from './picture-forms.ts';

test('the photo form becomes the picker; a PDF form stays', () => {
  const file = { id: 'file', kind: 'file' as const, label: 'File', accept: 'image/*', maxBytes: 1 };
  const d = pictureForms({ title: 'T', blocks: [{ t: 'form', id: 'photo', fields: [file], submit: { act: 'photo', label: 'Save' } }, { t: 'form', id: 'doc', fields: [file], submit: { act: 'doc-new', label: 'Save' } }] });
  assert.deepEqual(d.blocks.map((b) => (b.t === 'custom' ? b.key : b.t)), ['photo', 'form']);
});
