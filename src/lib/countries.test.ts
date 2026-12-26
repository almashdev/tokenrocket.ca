import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTRY_CHOICES } from './countries.ts';

test('a country is chosen by name: each once, ours first, every code with a name', () => {
  assert.deepEqual(COUNTRY_CHOICES.slice(0, 3).map((c) => c.label), ['Canada', 'United States', 'Afghanistan']);
  assert.equal(new Set(COUNTRY_CHOICES.map((c) => c.value)).size, COUNTRY_CHOICES.length);
  assert.deepEqual(COUNTRY_CHOICES.filter((c) => c.label === c.value), []);
});
