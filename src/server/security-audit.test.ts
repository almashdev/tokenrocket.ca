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
  for (const f of ['src/server/capture.ts', 'src/server/game.ts']) assert.match(read(f), /!await isPerson\(b\.turnstile, headers\)/, f);
  // no key on the server yet: production still wants a browser on our own page, it never waves everyone through
  assert.match(read('src/server/human.ts'), /if \(!env\.turnstileSecret\) return !env\.isProd \|\| fromOwnPage\(headers\);/);
});

test('the image says it is production, so emails leave, fakes are refused and files need the folder outside the container', () => {
  assert.match(read('infra/Dockerfile'), /^ENV .*\bAPP_ENV=production\b/m);
  assert.match(read('src/server/files.ts'), /if \(!dir && env\.isProd\) throw/);
});

test('the SES webhook refuses a notice older than an hour', () => {
  const s = read('src/app/api/webhooks/ses/route.ts');
  assert.match(s, /MAX_AGE_MS = 3600_000/);
  assert.ok(s.indexOf('MAX_AGE_MS)') < s.indexOf('email_suppress'));
});

// Dec 24 2026 (0076, REQ-034)
test('every job name is one the database accepts, or its failure would never raise an alert', () => {
  const names = [...read('src/server/jobs/tick.ts').matchAll(/\{ name: '([^']+)', every/g)].map((m) => m[1]!);
  assert.ok(names.length > 15);
  for (const n of names) assert.match(n, /^[a-z_]{2,40}$/, n);
});

test('the live chat is limited per connection, not only per name the browser gives', () => {
  assert.match(read('src/app/api/chat/route.ts'), /rate_check[\s\S]*rateKey\(req\.headers\)/);
});

test('asking for a sign-in link takes the same time for every address: the email goes out after the answer', () => {
  for (const f of ['src/server/actions/client.ts', 'src/server/mobile.ts']) { const s = read(f); assert.match(s, /after\(kickEmail\)/); assert.doesNotMatch(s, /client_link_begin[\s\S]{0,260}await kickEmail/, f); }
});

test('a proposal link opens a client session only while there is something to sign', () => {
  assert.match(read('src/server/actions/pay.ts'), /if \(!a\.signed\) \{\s+await startClientSession/);
});

test('behind the proxy req.url holds the container address: no handler compares or redirects with it', () => {
  // src/proxy.ts is middleware: Next makes its redirects relative
  for (const f of SRC.filter((x) => x !== 'src/proxy.ts')) { const t = read(f); assert.doesNotMatch(t, /new URL\(req\.url\)\.origin/, f); assert.doesNotMatch(t, /redirect\(new URL\([^)]*req\.url\)/, f); assert.doesNotMatch(t, /`, req\.url\)/, f); }
});
