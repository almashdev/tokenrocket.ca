import { test } from 'node:test';
import assert from 'node:assert/strict';
import { investorFeed } from '@almash/kit/investor';
import updates from './deck-updates.json' with { type: 'json' };

// The investor page hides a line that names a cost, a vendor or build work, and then shows "Release 2-3" for a title.
test('the newest release keeps its title and its first lines on the investor page', () => {
  const [first] = investorFeed(updates), written = updates[0]!;
  assert.equal(first!.id, written.id);
  // an investor reads no release code: "Release 2.24: lead sources" becomes "Lead sources" (kit 0.121.29)
  const said = written.title.replace(/^Release [\d.]+: /, '');
  assert.equal(first!.title, said.charAt(0).toUpperCase() + said.slice(1));
  assert.deepEqual(first!.points, written.points.slice(0, 6));
});
