import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// REQ-013: docs/owner/requirements.md is the one list of what the owner asked for, and it stays readable and true: every item
// says where it stands and when it is done, what it names as proof exists, and the master spec points to every item.
const ROOT = new URL('../../', import.meta.url).pathname;
const text = (f: string) => readFileSync(join(ROOT, f), 'utf8');
const items = text('docs/owner/requirements.md').split(/^### /m).slice(1).map((b) => ({ id: /^REQ-\d{3}\b/.exec(b)?.[0] ?? null, title: b.slice(0, b.indexOf('\n')), body: b }));
const line = (b: string, name: string) => new RegExp(`^- ${name}: (.+)$`, 'm').exec(b)?.[1] ?? '';

test('every owner request has one number, where it stands and when it is done (REQ-013)', () => {
  assert.ok(items.length >= 48);
  assert.deepEqual(items.filter((i) => !i.id).map((i) => i.title), []);
  const ids = items.map((i) => i.id);
  assert.deepEqual(ids.filter((x, n) => ids.indexOf(x) !== n), []);
  for (const i of items) {
    assert.match(line(i.body, 'Status'), /^(done|in progress|not started|waiting)/, `${i.id}: a status`);
    assert.ok(line(i.body, 'Done when'), `${i.id}: a Done when line`);
    if (line(i.body, 'Status').startsWith('done')) assert.ok(line(i.body, 'Proof').length > 10 && !/^(none|not started)/.test(line(i.body, 'Proof')), `${i.id}: done needs its proof`);
    if (line(i.body, 'Status').startsWith('waiting')) assert.match(line(i.body, 'Status'), /^waiting( on the owner)?: .{10,}/, `${i.id}: says what it waits for`);
  }
});
test('the files named as proof and as test exist (REQ-013)', () => {
  const lost = items.flatMap((i) => [...i.body.matchAll(/^- (?:Proof|Test): (.*)$/gm)].flatMap((m) => [...m[1]!.matchAll(/(?<![\w/.-])(?:src|db|docs|tests|scripts|emails|apps|public|infra|\.github)\/[\w./()[\]-]*\w/g)].map((p) => p[0])).filter((p) => !existsSync(join(ROOT, p))).map((p) => `${i.id}: ${p}`));
  assert.deepEqual(lost, []);
});
test('the master spec names every request (REQ-013)', () => {
  const spec = text('docs/owner/master-spec.md');
  assert.deepEqual(items.map((i) => i.id!).filter((id) => !spec.includes(id)), []);
});
