import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Copy rules for this business (CLAUDE.md "Security" and "Look and copy"): no investment advice or promises about
// token prices, listings or returns; no long dashes; nothing left over from the code source or another brand.
const ROOT = new URL('../../', import.meta.url).pathname;
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'db')), ...walk(join(ROOT, 'emails'))].filter((f) => /\.(tsx?|sql|json)$/.test(f) && !f.endsWith('.test.ts'));
const BANNED: Array<[RegExp, string]> = [
  [/guaranteed? (returns?|profits?|listings?|gains?)/i, 'a guarantee of returns or listings'],
  [/\b\d+x (returns?|gains?|your)/i, 'a multiple promise'], [/risk[- ]free/i, 'risk free'], [/to the moon|will moon\b/i, 'price hype'],
  [/price (will|is going to) (rise|go up|pump|increase)/i, 'a price prediction'], [/we (will )?get you listed/i, 'a listing promise'], [/financial advisors? you can trust/i, 'advice claim'],
  [new RegExp("[\\u2014\\u2013]"), 'a long dash'],
  [/carma ?cars|\b(renter|vehicle|fleet|VIN|licen[cs]e plate)\b/i, 'wording from the code source'],
  [/zillions|cleanguys|piggybank|adrunners|boook\b|\bejar\b/i, 'another brand']
];
test('copy rules hold across pages, emails and seed content', () => {
  const hits: string[] = [];
  // REQ-050: the agents' banned words sit in one JSON value of the generated migration; only that value is skipped
  // REQ-085: the quiet blog links the other Almash businesses on purpose (kit blog rules), and its config lists the banned words
  const notes = (f: string) => f.includes('/src/features/notes/');
  for (const f of files) {
    if (f.endsWith('/src/features/notes/config.ts')) continue;
    const lines = readFileSync(f, 'utf8').split('\n');
    // the brand list of the check itself and the porting notes may name the source
    lines.forEach((line, i) => { if (/^\s*(--|\/\/).*ported from carmacars /.test(line) || /^const SISTERS = /.test(line)) return; for (const [re, why] of BANNED) if (!(notes(f) && why === 'another brand') && re.test(line.replace(/postcard to the moon/gi, '').replace(/"banned":"(?:[^"\\]|\\.)*"/, ''))) hits.push(`${f.slice(ROOT.length)}:${i + 1} ${why}`); });
  }
  assert.deepEqual(hits, []);
});
test('no real-looking contact details in the repo: test data uses example.test', () => {
  const hits: string[] = [];
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.[A-Za-z.]{2,})/g)) {
    if (!/^(example\.test|tokenrocket\.ca|tokenrocket\.invalid|agents\.invalid|project\.xyz|.*example\.test)$/i.test(m[1]!)) hits.push(`${f.slice(ROOT.length)} ${m[0]}`);
  }
  assert.deepEqual(hits, []);
});
