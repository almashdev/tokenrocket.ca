import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// REQ-022: every email and alert has its row in docs/notifications/registry.md. CI runs the two kit checks on the real file;
// here they meet an event with no entry, and must stop.
const ROOT = new URL('../../', import.meta.url).pathname;
const registry = readFileSync(join(ROOT, 'docs/notifications/registry.md'), 'utf8');
const run = (bin: string, text: string) => {
  const dir = mkdtempSync(join(tmpdir(), 'tr-registry-')), file = join(dir, 'registry.md');
  writeFileSync(file, text);
  const r = spawnSync('node', [join(ROOT, 'node_modules/@almash/kit/bin', bin), '--registry', file], { cwd: ROOT, encoding: 'utf8' });
  rmSync(dir, { recursive: true });
  return { code: r.status, out: r.stdout + r.stderr };
};
test('an email with no row in the registry stops the build (REQ-022)', () => {
  assert.equal(run('check-notification-registry.mjs', registry).code, 0);
  const r = run('check-notification-registry.mjs', registry.replace(/^\| `payment_receipt` .*\n/m, ''));
  assert.equal(r.code, 1);
  assert.match(r.out, /payment_receipt: in the email catalogue but not in/);
});
test('an event with no row in the phone map stops the build (REQ-022)', () => {
  const r = run('notification-map.mjs', `${registry}\n| \`client_new_event\` | client | transactional | A new event | yes |\n`);
  assert.notEqual(r.code, 0);
  assert.match(r.out, /client_new_event: in the registry, not in the map/);
});
test('the registry holds no open candidate and every row is wired (REQ-022)', () => {
  assert.ok(!/candidate/i.test(registry));
  const rows = registry.split('\n').filter((l) => /^\| `/.test(l)).map((l) => l.split('|').map((c) => c.trim()));
  assert.ok(rows.length >= 79);
  assert.deepEqual(rows.filter((r) => !/^yes/.test(r[5] ?? '')).map((r) => r[1]), []);
});
