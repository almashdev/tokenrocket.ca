import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The code half of the November 2026 security audit (docs/security/audit-2026-11.md); the database half is
// db/tests/17_security_audit.sql and the refund block of 13_r2_projects.sql.
const ROOT = new URL('../../', import.meta.url).pathname;
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(join(ROOT, dir))) {
    const p = join(dir, f);
    if (statSync(join(ROOT, p)).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts')) out.push(p);
  }
  return out;
}
const SRC = walk('src');

test('finding 1: a client token names a database session, and sign-out ends it (web and app)', () => {
  const cs = read('src/server/client-session.ts');
  assert.match(cs, /JSON\.stringify\(\{ s: sessionId/);
  assert.match(cs, /'client_session_client'/);
  assert.match(cs, /endClientToken\(jar\.get\(CLIENT_COOKIE\)/);
  const m = read('src/server/mobile.ts');
  assert.doesNotMatch(m, /sealClient\(|openClient\(/);
  assert.match(m, /case 'POST \/auth\/sign-out': \{[\s\S]*?endClientToken/);
  assert.match(m, /const token = await newClientToken\(id\)/);
});

test('finding 2: a break-glass code is used once, and guessing is limited across every address', () => {
  const s = read('src/app/api/local-sign-in/route.ts');
  assert.match(s, /acceptedStep\(/);
  assert.match(s, /'local_admin_step'/);
  assert.doesNotMatch(s, /checkCode\(/);
  assert.match(s, /'local:all', 20, '1 hour'/);
  assert.match(s, /\.catch\(\(\) => false\)/, 'a limit that cannot be checked refuses');
});

test('checklist 11: the client address is only CF-Connecting-IP', () => {
  for (const f of SRC) assert.doesNotMatch(read(f).toLowerCase(), /x-forwarded-for|x-real-ip/, f);
  assert.match(read('src/server/request.ts'), /h\.get\('cf-connecting-ip'\)/);
});

test('public keys are read at run time: no NEXT_PUBLIC_ value in the code', () => {
  for (const f of SRC) assert.doesNotMatch(read(f), /process\.env\.NEXT_PUBLIC_/, f);
});

test('the enquiry form sends the bot check answer the server checks', () => {
  assert.match(read('src/features/site/enquiry-form.tsx'), /token\.current = x[\s\S]*turnstile: token\.current/);
  assert.match(read('src/server/capture.ts'), /verifyTurnstile\(\{ secret: env\.turnstileSecret, token: typeof b\.turnstile/);
});

test('the SES webhook refuses a notice older than an hour', () => {
  const s = read('src/app/api/webhooks/ses/route.ts');
  assert.match(s, /MAX_AGE_MS = 3600_000/);
  assert.ok(s.indexOf('MAX_AGE_MS)') < s.indexOf('email_suppress'));
});
