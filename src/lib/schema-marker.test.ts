import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { SCHEMA_MARKER } from './schema-marker.ts';

const dir = new URL('../../db/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
test('SCHEMA_MARKER equals the newest migration', () => { assert.equal(SCHEMA_MARKER, files.at(-1)!.slice(0, 4)); });
test('migrations are numbered without gaps and each ends by setting its own marker', () => {
  files.forEach((f, i) => {
    assert.match(f, /^\d{4}_[a-z0-9_]+\.sql$/);
    assert.equal(Number(f.slice(0, 4)), i + 1, `${f} is out of sequence`);
    const tail = readFileSync(new URL(f, dir), 'utf8').trim().split('\n').at(-1)!;
    assert.equal(tail, `update app.schema_marker set version = ${i + 1}, applied_at = now();`, f);
  });
});
