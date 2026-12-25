import { test } from 'node:test';
import assert from 'node:assert/strict';
import { investorFeed } from '@almash/kit/investor';
import updates from './deck-updates.json' with { type: 'json' };

// The investor page hides a line that names a cost, a vendor or build work, and then shows "Release 2-3" for a title.
test('the newest release keeps its title and its first lines on the investor page', () => {
  const [first] = investorFeed(updates), written = updates[0]!;
  assert.equal(first!.id, written.id);
  assert.equal(first!.title, written.title);
  assert.deepEqual(first!.points, written.points.slice(0, 6));
});
