import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { MIN_FILL_S, POW_S, newQuestion, rightAnswer, zeroBits } from './bot-check-logic.ts';
import { sha256, solve } from '../../../apps/tokenrocket-native/src/bot-check.ts';

const SECRET = 'a-test-secret-of-at-least-32-characters';
test('the app and the server agree: the phone finds the answer, the server takes it, a wrong one is refused', async () => {
  const now = Date.now(), { question, bits } = newQuestion(SECRET, now), later = now + (MIN_FILL_S + 1) * 1000;
  const answer = await solve(question, bits, () => Promise.resolve());
  assert.ok(answer);
  assert.ok(rightAnswer(question, answer, SECRET, later));
  assert.equal(rightAnswer(question, answer, SECRET, now), null, 'too fast for a person');
  assert.equal(rightAnswer(question, answer, SECRET, now + (POW_S + 1) * 1000), null, 'too old');
  assert.equal(rightAnswer(question, answer, 'another-secret-of-at-least-32-characters', later), null, 'not our question');
  assert.equal(rightAnswer(`${question}x`, answer, SECRET, later), null);
  assert.equal(rightAnswer(question, '-1', SECRET, later), null);
  assert.equal(rightAnswer(question, undefined, SECRET, later), null);
  let wrong = 0; while (zeroBits(createHash('sha256').update(`${question}:${wrong}`).digest()) >= bits) wrong++;
  assert.equal(rightAnswer(question, String(wrong), SECRET, later), null, 'work not done');
});
test('the app has a correct SHA-256 (it runs in the phone, without a crypto module)', () => {
  for (const s of ['', 'abc', 'a'.repeat(55), 'b'.repeat(56), 'c'.repeat(64), 'd'.repeat(300)]) assert.equal(Buffer.from(sha256(s)).toString('hex'), createHash('sha256').update(s).digest('hex'), String(s.length));
});
test('leading zero bits', () => { assert.equal(zeroBits(Uint8Array.of(0, 0, 255)), 16); assert.equal(zeroBits(Uint8Array.of(0, 16)), 11); assert.equal(zeroBits(Uint8Array.of(128)), 0); });
