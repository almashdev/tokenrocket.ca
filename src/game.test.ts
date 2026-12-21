import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The game stays off until an Admin writes a prize (almash REQ-111, REQ-027): the migration seeds it off and empty,
// and the popup asks the server before it shows anything.
const mig = readFileSync(new URL('../db/migrations/0071_cookie_jar_game.sql', import.meta.url), 'utf8');
const popup = readFileSync(new URL('./features/game/JarGame.tsx', import.meta.url), 'utf8');

test('the game is seeded off with an empty prize', () => {
  assert.match(mig, /'game\.on', 'false'/);
  assert.match(mig, /'game\.prize', '""'/);
});
test('the server refuses to switch the game on without a prize', () => {
  assert.match(mig, /Write the prize first/);
  assert.match(mig, /Switch the game off before you empty the prize/);
});
test('the popup shows only after the server answers ok', () => {
  assert.match(popup, /if \(!off && r\.ok && r\.token && r\.prize\) setPlay/);
});
