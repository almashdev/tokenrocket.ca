import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Block, Field } from '@almash/kit/native-app/view';
import { chatStart, countAt, glow, isId, mergePoll, newId, parseCount, partsFor, sectionAt, skyColour, splitHead, splitSections, starCount, starPool, stillNeeded } from './site-logic.ts';
import { matches } from './routes.ts';

test('the home document splits into the website sections and finds the form', () => {
  const b: Block[] = [{ t: 'badges', items: [{ text: 'A' }] }, { t: 'h1', text: 'x' }, { t: 'badges', items: [{ text: 'B' }] }, { t: 'p', text: 'y' }, { t: 'badges', items: [{ text: 'C' }] }, { t: 'form', id: 'e', fields: [], submit: { act: 'send', label: 'Go' } }];
  const r = splitSections(b);
  assert.deepEqual(r.sections.map((s) => s.length), [2, 2, 2]);
  assert.equal(r.form?.id, 'e');
  assert.equal(splitSections([{ t: 'p', text: 'no tag' }]).sections.length, 1);
});
test('headlines get the website red tail', () => {
  assert.deepEqual(splitHead('Launch Your Crypto Project Into Orbit'), ['Launch Your Crypto Project ', 'Into Orbit']);
  assert.deepEqual(splitHead('Something else'), ['Something else', '']);
});
test('numbers count up like the website and end exact', () => {
  assert.deepEqual(parseCount('2k+'), { n: 2, after: 'k+' });
  assert.equal(parseCount('n/a'), null);
  assert.equal(countAt(100, 0), 0); assert.equal(countAt(100, 30), 50); assert.equal(countAt(100, 60), 100); assert.equal(countAt(7, 59), 6);
});
test('the section in view follows the scroll', () => {
  const tops = [0, 800, 1600, 2400];
  assert.equal(sectionAt(0, 800, tops), 0); assert.equal(sectionAt(500, 800, tops), 1); assert.equal(sectionAt(1300, 800, tops), 2); assert.equal(sectionAt(9999, 800, tops), 3); assert.equal(sectionAt(0, 800, []), 0);
});
test('the rocket comes apart in the website order and the sky changes late', () => {
  assert.deepEqual(Object.values(partsFor(0)).slice(0, 7), [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(partsFor(1).nose, 1); assert.equal(partsFor(1).upper, 0);
  assert.equal(partsFor(2).upper, 1); assert.equal(partsFor(3).lower, 1); assert.equal(partsFor(4).finL, 1); assert.equal(partsFor(4).engine, 0);
  assert.equal(partsFor(5).engine, 1); assert.equal(partsFor(5).flame, 1); assert.equal(partsFor(99).engine, 1); assert.equal(partsFor(-3).nose, 0);
  assert.ok(partsFor(4).flameY > partsFor(1).flameY);
  assert.equal(starCount(0), 50); assert.equal(starCount(5), 200);
  assert.equal(skyColour(3), '#060918'); assert.equal(skyColour(4), '#0a1628');
  assert.ok(Math.abs(glow(1) - 0.15) < 1e-9);
});
test('stars keep their places and ids look like uuids', () => {
  assert.deepEqual(starPool(5), starPool(5)); assert.deepEqual(starPool(3), starPool(5).slice(0, 3));
  assert.ok(starPool(50).every((s) => s.x >= 0 && s.x < 100 && s.size >= 1 && s.size < 3));
  const id = newId(); assert.ok(isId(id)); assert.equal(id.length, 36); assert.notEqual(id, newId());
  assert.equal(isId('nope'), false);
});
test('the form says what is still needed in the website words', () => {
  const f: Field[] = [{ id: 'name', kind: 'text', label: 'Name', required: true }, { id: 'stage', kind: 'select', label: 'Project Stage', required: true, options: [] }, { id: 'x', kind: 'text', label: 'Other', required: true }, { id: 'y', kind: 'text', label: 'Opt' }];
  assert.deepEqual(stillNeeded(f, { name: ' ', stage: 'idea' }), ['your name', 'other']);
  assert.deepEqual(stillNeeded(f, { name: 'a', stage: 'i', x: 'z' }), []);
});
test('chat: new messages merge once, a typed message is replaced by the server copy, a lost chat resets', () => {
  let s = mergePoll({ ...chatStart, token: 'a'.repeat(64) }, { ok: true, status: 'ai', messages: [{ id: 1, sender: 'ai', body: 'Hi' }] });
  assert.equal(s.msgs.length, 1); assert.equal(s.last, 1);
  s = { ...s, msgs: [...s.msgs, { id: -5, sender: 'visitor', body: 'typed' }] };
  s = mergePoll(s, { ok: true, messages: [{ id: 1, sender: 'ai', body: 'Hi' }, { id: 2, sender: 'visitor', body: 'typed' }], staff_typing: true, agent: 'Sam' });
  assert.deepEqual(s.msgs.map((m) => m.id), [1, 2]); assert.equal(s.typing, true); assert.equal(s.agent, 'Sam');
  assert.equal(mergePoll(s, { ok: false, error: 'server' }), s);
  assert.deepEqual(mergePoll(s, { ok: false, error: 'not_found' }), chatStart);
});
test('the site routes resolve', () => {
  assert.equal(matches('/crypto/:coin/*', '/crypto/bitcoin'), true);
  assert.equal(matches('/services/:slug/:chain/*', '/services/x/base/in/canada'), true);
});
