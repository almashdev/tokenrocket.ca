import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { checkMeta } from '@almash/kit/src/seo/meta.ts';
import { render } from '@almash/kit/src/guides/markdown.ts';
import { PLAYBOOKS, contentOf, datesOf, linked, marksIn, named, playbookBySlug, playbookForReason, playbooksForService, wordsOf } from './index.ts';
import { SOURCES, sourceById } from './sources.ts';
import { promises, similarity } from '../seo-pages/text.ts';
import { REASONS, coinBySlug } from '../../lib/seo-grid/crypto.ts';

const texts = (p: (typeof PLAYBOOKS)[number]) => [p.title, p.h1, p.description, p.lead, ...p.facts.flat(), ...p.sections.flatMap((s) => [s.heading, s.md, ...(s.table ? [...s.table.head, ...s.table.rows.flat()] : [])]), ...p.faq.flatMap((f) => [f.q, f.a])];

test('at least twelve playbooks of 800 to 1,800 words, each with its own address, title and description', () => {
  assert.ok(PLAYBOOKS.length >= 12);
  for (const k of ['slug', 'title', 'h1', 'description'] as const) assert.equal(new Set(PLAYBOOKS.map((p) => p[k])).size, PLAYBOOKS.length, k);
  for (const p of PLAYBOOKS) {
    const n = wordsOf(p); assert.ok(n >= 800 && n <= 1800, `${p.slug}: ${n} words`);
    assert.deepEqual(checkMeta({ title: p.title, description: p.description }, ' | TokenRocket'), [], p.slug);
    assert.ok(p.sections.length >= 4 && p.faq.length >= 3 && p.facts.length >= 3, p.slug);
    assert.equal(new Set(p.sections.map((s) => s.id)).size, p.sections.length, `${p.slug}: section ids`);
  }
});
test('every source mark names a listed source, and every listed source is cited in the text', () => {
  for (const p of PLAYBOOKS) {
    const used = new Set(p.sections.flatMap((s) => marksIn(s.md)));
    for (const id of used) assert.ok(sourceById(id) && p.sources.includes(id), `${p.slug}: ${id}`);
    for (const id of p.sources) assert.ok(used.has(id), `${p.slug}: ${id} is listed and never cited`);
  }
  for (const [id, s] of Object.entries(SOURCES)) { assert.match(s.url, /^https:\/\/[^\s?]+(\?hl=en)?$/, id); assert.match(s.read, /^\d{4}-\d{2}-\d{2}$/, id); }
});
test('the updated day moves only with the content: run scripts/playbook-dates.ts after an edit', () => {
  for (const p of PLAYBOOKS) {
    const d = datesOf(p.slug); assert.ok(d, `${p.slug} has no dates`);
    assert.equal(d.hash, createHash('sha256').update(contentOf(p)).digest('hex').slice(0, 16), `${p.slug} changed: run node --experimental-strip-types scripts/playbook-dates.ts`);
    assert.ok(d.updated >= d.published);
  }
});
test('nothing promises a price, a listing or a return, and no long dash is used', () => {
  for (const p of PLAYBOOKS) for (const t of texts(p)) { assert.deepEqual(promises(t), [], `${p.slug}: ${t.slice(0, 80)}`); assert.ok(!/[\u2013\u2014]/.test(t), `${p.slug}: long dash`); }
});
test('related links point at things that exist', () => {
  for (const p of PLAYBOOKS) {
    for (const n of p.next) assert.ok(playbookBySlug(n) && n !== p.slug, `${p.slug}: next ${n}`);
    for (const c of p.coins) assert.ok(coinBySlug(c), `${p.slug}: coin ${c}`);
    assert.ok(p.services.length > 0 && p.tools.every((t) => t.startsWith('/tools/')), p.slug);
  }
  for (const r of REASONS) assert.ok(playbookForReason(r.slug), r.slug);
  for (const s of new Set(REASONS.map((r) => r.service))) assert.ok(playbooksForService(s).length > 0, s);
});
test('the text renders with its links on the web and with the source names in the app', () => {
  for (const p of PLAYBOOKS) for (const s of p.sections) {
    const r = render(linked(s.md), { idPrefix: s.id }); assert.deepEqual(r.warnings, [], `${p.slug} ${s.id}`);
    assert.ok(!/\[\[|\]\]/.test(r.html) && !/\[\[|\]\]/.test(named(s.md)), `${p.slug} ${s.id}`);
  }
});
test('no two playbooks say the same thing', () => {
  for (let i = 0; i < PLAYBOOKS.length; i++) for (let j = i + 1; j < PLAYBOOKS.length; j++) { const x = similarity(texts(PLAYBOOKS[i]!).join(' '), texts(PLAYBOOKS[j]!).join(' ')); assert.ok(x < 0.05, `${PLAYBOOKS[i]!.slug} and ${PLAYBOOKS[j]!.slug}: ${x.toFixed(2)}`); }
});
