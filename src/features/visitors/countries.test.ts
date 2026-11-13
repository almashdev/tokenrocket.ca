import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, MAP_H, MAP_W, dots } from './countries.ts';

test('every country centre is a real coordinate and lands on the sheet', () => {
  for (const [code, [name, lat, lng]] of Object.entries(COUNTRIES)) {
    assert.match(code, /^[A-Z]{2}$/); assert.ok(name.length > 2);
    assert.ok(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180, code);
  }
  const { dots: d } = dots(Object.keys(COUNTRIES).map((country) => ({ country, live: 0, day: 1, hot: 0 })));
  assert.ok(d.every((x) => x.x >= 0 && x.x <= MAP_W && x.y >= 0 && x.y <= MAP_H));
});
test('busier countries get bigger dots, drawn first; unknown codes are listed, not dropped', () => {
  const r = dots([{ country: 'CA', live: 1, day: 4, hot: 0 }, { country: 'US', live: 3, day: 100, hot: 2 }, { country: 'ZZ', live: 0, day: 1, hot: 0 }]);
  assert.deepEqual(r.dots.map((x) => x.code), ['US', 'CA']);
  assert.ok(r.dots[0]!.r > r.dots[1]!.r && r.dots[0]!.r <= 22);
  assert.deepEqual(r.unplaced.map((x) => x.country), ['ZZ']);
});
