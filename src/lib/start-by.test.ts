import assert from 'node:assert/strict';
import { test } from 'node:test';
import { signByLine, staffStartLine } from './start-by.ts';

const v = { start_by: '2026-12-30', launch_on: '2027-02-10', weeks: 6 };
test('the day to sign by is said before the day, and on the day it is today', () => {
  assert.equal(signByLine(v, '2026-12-27'), 'Sign by December 30, 2026 to keep the full 6 weeks before your launch on February 10, 2027.');
  assert.match(signByLine(v, '2026-12-30')!, /^Sign today: .* February 10, 2027\./);
  assert.match(signByLine({ ...v, weeks: 1 }, '2026-12-27')!, /the full 1 week before/);
  assert.equal(signByLine({ ...v, launch_on: null }, '2026-12-27'), 'Sign by December 30, 2026 so we can plan the start.');
});
test('nothing is said without a day', () => { assert.equal(signByLine({ start_by: null, weeks: 6 }), null); assert.equal(staffStartLine({ weeks: null }), null); });
test('staff read the day and the launch', () => {
  assert.equal(staffStartLine(v, '2026-12-27'), 'Not signed. The work must start by December 30, 2026 for the launch on February 10, 2027.');
  assert.match(staffStartLine(v, '2027-01-02')!, /^Late: /);
});
