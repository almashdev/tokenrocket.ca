// Stamps src/features/playbooks/dates.ts. The updated day of a playbook moves only when what a reader reads has changed (its
// fingerprint differs), so the dates on the page, in the markup and in the sitemap are true (the rule of migration 0070).
//   node --experimental-strip-types scripts/playbook-dates.ts            stamps today on what changed
//   node --experimental-strip-types scripts/playbook-dates.ts 2026-12-24 stamps that day
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { DATES } from '../src/features/playbooks/dates.ts';
import { PLAYBOOKS, contentOf } from '../src/features/playbooks/index.ts';
import type { PlaybookDate } from '../src/features/playbooks/types.ts';

const day = process.argv[2] ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('give the day as YYYY-MM-DD');
const next: Record<string, PlaybookDate> = {};
for (const p of PLAYBOOKS) {
  const hash = createHash('sha256').update(contentOf(p)).digest('hex').slice(0, 16), old = DATES[p.slug];
  next[p.slug] = old && old.hash === hash ? old : { published: old?.published ?? day, updated: day, hash };
  if (next[p.slug] !== old) console.log(`${p.slug}: ${old ? 'changed' : 'new'}, ${day}`);
}
writeFileSync(new URL('../src/features/playbooks/dates.ts', import.meta.url), `import type { PlaybookDate } from './types.ts';\n\n// Written by scripts/playbook-dates.ts; do not edit by hand.\nexport const DATES: Record<string, PlaybookDate> = {\n${Object.entries(next).map(([k, v]) => `  '${k}': { published: '${v.published}', updated: '${v.updated}', hash: '${v.hash}' }`).join(',\n')}\n};\n`);
