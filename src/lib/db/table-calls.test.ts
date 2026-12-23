import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// rpc() reads one value. On a function that returns a table it gives back a single record as text (the Admin digest
// was never sent for that reason), so those functions go through rpcRows().
test('a function that returns a table is called with rpcRows', () => {
  const tables = new Set<string>();
  for (const f of readdirSync('db/migrations')) {
    if (!f.endsWith('.sql')) continue;
    // the argument list may nest one level of brackets: default now(), numeric(10,2)
    for (const m of readFileSync(`db/migrations/${f}`, 'utf8').matchAll(/function\s+app\.(\w+)\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*returns\s+(?:table|setof)\b/gi)) tables.add(m[1]!);
  }
  const bad: string[] = [];
  for (const f of readdirSync('src', { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(f) || /\.test\./.test(f)) continue;
    for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(/\brpc(?:<.*?>)?\(\s*'(\w+)'/g)) if (tables.has(m[1]!)) bad.push(`src/${f}: ${m[1]}`);
  }
  assert.ok(tables.has('admin_digest_due'));
  assert.deepEqual(bad, []);
});
