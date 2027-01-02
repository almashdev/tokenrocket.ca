import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import type { Block } from '@almash/kit/native-app/view';
import * as B from './mobile-views/account-build.ts';
import { readOnly, viewLink, viewedDoc, type Viewed } from './mobile-views/view-as-doc.ts';

const V: Viewed = { view: '00000000-0000-4000-8000-00000000abcd', kind: 'client', name: 'Cleo Client', email: 'cleo@example.test', until: '2027-01-02T15:30:00Z' };
const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('every action a client or an emailed link can run refuses while an Admin views the account', () => {
  for (const f of ['client', 'pay', 'review', 'my-request', 'case-studies']) {
    const parts = src(`./actions/${f}.ts`).split(/^export async function /m).slice(1);
    for (const p of parts) {
      const name = p.slice(0, p.indexOf('('));
      if (/^(saveReport|saveCase|publishCase)$/.test(name)) continue;   // staff actions: the staff door asks who it is
      assert.match(p.split('\n').slice(0, 8).join('\n'), /await (viewing|notInView)\(/, `${f}.ts ${name}`);
    }
  }
  assert.match(src('./client-session.ts').split('export async function startClientSession')[1]!.slice(0, 400), /viewing\(\)/, 'no session starts either');
});
test('no page of the account reads around the view', () => {
  const files = (readdirSync(new URL('../app/account', import.meta.url), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) assert.doesNotMatch(src(`../app/account/${f}`), /rpc(<[^(]*>)?\(['"](client_|invoice_doc)/, f);
});
test('links stay inside the view; a private link has no place', () => {
  assert.equal(viewLink('/account/projects/x#owed', V), `/admin/view-as/${V.view}/projects/x#owed`);
  for (const p of ['/proposal/view-only', '/pay/abc', '/approve/abc', '/review/a', '/my-request/a', '/sign/a', '/investor']) assert.equal(viewLink(p, V), null, p);
  assert.equal(viewLink('/guide', V), '/guide');
  assert.equal(viewLink('/account', { ...V, kind: 'investor' }), null);
});
test('the app page keeps files and Stop, and no form', () => {
  const me: B.Me = { id: V.view, name: V.name, email: V.email, company: null, country: null, second_name: null, second_email: null, terms_ok: false, terms_version: '1', delete_asked_at: null } as B.Me;
  const d = viewedDoc(B.profileDoc(me, { blocker: null, email: V.email, sent_at: null, minutes: 30 }), V, '/profile', '10:30');
  const flat = (b: Block[]): Block[] => b.flatMap((x) => [x, ...(x.t === 'card' || x.t === 'panel' ? flat(x.blocks) : [])]);
  const all = flat(d.blocks);
  assert.equal(all.some((b) => b.t === 'form'), false);
  assert.deepEqual(all.flatMap((b) => (b.t === 'button' && b.act ? [b.act.act] : [])), ['stop']);
  assert.ok(all.some((b) => b.t === 'quiet' && /switched off while you view/.test(b.text)));
  assert.deepEqual(readOnly([{ t: 'button', label: 'PDF', act: { act: 'file', label: 'PDF' } }], V).length, 1);
});
