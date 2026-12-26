import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// Every write a person can do on the staff and Admin pages of the website is also in the app. The page check (parity) saw that a
// lead opens in the app; it did not see that nobody could answer it there (REQ-120).
const WEB_ONLY: Record<string, string> = {
  release_seen_mark: 'What\'s new marks itself read; the app shows no pop-up',
  settings_save: 'the website saves a page of settings at once, the app one by one (setting_set)'
};
const files = (dir: string): string[] => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => join(dir, f));
const read = (fs: string[]) => fs.map((f) => readFileSync(f, 'utf8')).join('\n');

test('every staff write of the website has its act in the app', () => {
  const web = read(['src/app/staff', 'src/app/admin', 'src/features', 'src/server/actions'].flatMap(files)), app = read(files('src/server/mobile-views'));
  const names = new Set([/<Do\s[^>]*?name="([a-z_]+)"/g, /["'](?:staff_do|admin_do)["'],\s*["']([a-z_]+)["']/g, /\brun\(["']([a-z_]+)["']/g, /\bwrite\(f, ["']([a-z_]+)["']/g].flatMap((re) => [...web.matchAll(re)].map((m) => m[1]!)));
  assert.ok(names.size > 60, `only ${names.size} found: the pages write in a new way, teach it to this test`);
  assert.deepEqual([...names].filter((n) => !(n in WEB_ONLY) && !new RegExp(`\\b${n}\\b`).test(app)).sort(), []);
});
