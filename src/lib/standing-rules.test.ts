import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { privateName } from '@almash/kit/src/seo/private-names.ts';

// Owner rules that hold for the whole repository, read from every file git keeps.
const ROOT = new URL('../../', import.meta.url).pathname;
const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter((f) => f && existsSync(join(ROOT, f)));
const text = (f: string) => readFileSync(join(ROOT, f), 'utf8');

// REQ-007: this repository is public. The kit holds the name as hashes, so it is written nowhere, here neither. The pages the
// server answers with and the sitemaps are read by the SEO audit of scripts/smoke.ts, the emails by emails/emails.test.ts.
test('no file of this repository names the owner (REQ-007)', () => {
  assert.ok(files.length > 1000);
  const hits = files.filter((f) => privateName(f.replace(/[^\p{L}]+/gu, ' ')) || privateName(text(f)));
  assert.deepEqual(hits, []);
});
test('the check finds a name in any case, beside other words (REQ-007)', () => {
  const made_up = new Set([createHash('sha256').update('exampleton').digest('hex')]);
  assert.match(privateName('<p>Founded by EXAMPLETON, Toronto</p>', made_up)!, /EXAMPLETON/);
  assert.equal(privateName('<p>Founded in Toronto</p>', made_up), null);
});

const code = files.filter((f) => /^(src|scripts|emails|infra|apps|\.github)\/|^[^/]+\.(json|ts|mjs)$/.test(f) && !/\.test\.(ts|mjs)$|package-lock\.json$/.test(f)
  && f !== 'src/features/notes/config.ts');   // its list of words a note may not use
const using = (re: RegExp) => code.flatMap((f) => text(f).split('\n').flatMap((l, i) => (re.test(l) ? [`${f}:${i + 1}`] : [])));
test('nothing here runs on Vercel, a Cloudflare Worker, Supabase cloud or OpenClaw (REQ-002)', () => {
  assert.deepEqual(using(/vercel|wrangler|opennext|openclaw|supabase\.co\b/i), []);
  assert.deepEqual(files.filter((f) => /(^|\/)(vercel\.json|wrangler\.(toml|jsonc?)|open-next\.config\.ts)$/.test(f)), []);
});
test('no card processor and no outside bookkeeping (REQ-012, REQ-018)', () => {
  assert.deepEqual(using(/helcim|airwallex|xero\b|quickbooks|\bstripe[._/-]|['"@]stripe\b/i).filter((h) => !h.startsWith('scripts/smoke.ts:')), []);   // the smoke test proves the old card address is gone
});
