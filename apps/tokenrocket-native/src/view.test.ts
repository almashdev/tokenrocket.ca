import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matches } from './routes.ts';
import { linkState, safePath, split } from './path.ts';
import { UPDATE, isPage, safeDoc, withoutSelf } from './safe-doc.ts';
import { timedFetch } from './net.ts';

test('route patterns match like the server', () => {
  assert.equal(matches('/staff/leads/:id', '/staff/leads/abc'), true);
  assert.equal(matches('/staff/leads/:id', '/staff/leads'), false);
  assert.equal(matches('/crypto/*', '/crypto/btc/price'), true);
});
test('a route splits into path and query', () => assert.deepEqual(split('/staff/leads?tab=mine'), { path: '/staff/leads', query: 'tab=mine' }));

test('a link opens its own page with the portals behind it, and keeps its query', () => {
  const at = (l: string) => { const r = linkState(l).routes; assert.equal(r[0]!.name, 'Portals'); return r[1] && 'params' in r[1] ? r[1].params.path : null; };
  assert.equal(at('account/verify?t=abc'), '/account/verify?t=abc');
  assert.equal(at('/staff-callback?code=a.b&state=c'), '/staff-callback?code=a.b&state=c');
  for (const home of ['', '/', '/app', '/app?x=1', '/?utm_source=x']) assert.equal(at(home), null, home);
});
test('only paths of the app open from outside', () => {
  assert.equal(safePath('/account/updates'), '/account/updates');
  for (const bad of ['https://evil.example.test', '//evil.example.test', '/a b', '/\\evil', 'account', null, 7]) assert.equal(safePath(bad), null, String(bad));
});
test('a newer server cannot close an older app: unknown or broken blocks become one update line', () => {
  const d = safeDoc({ title: 'T', blocks: [{ t: 'p', text: 'x' }, { t: 'hologram' }, { t: 'list' }, null, { t: 'card', blocks: [{ t: 'orbit' }, { t: 'h3', text: 'y' }] }, { t: 'form', id: 'f', fields: [{ id: 'a', kind: 'retina', label: 'A' }], submit: { act: 'x', label: 'X' } }] });
  assert.deepEqual(d.blocks.map((b) => (b.t === 'custom' ? b.key : b.t)), ['p', 'update', 'card', 'update']);
  assert.deepEqual(d.blocks[2], { t: 'card', blocks: [UPDATE, { t: 'h3', text: 'y' }] });
  for (const junk of [null, 'x', { title: 'x' }, []]) assert.deepEqual(safeDoc(junk).blocks, [UPDATE]);
});
test('the actions of a page never lead to the page itself', () => {
  const d = withoutSelf({ title: 'T', search: true, blocks: [], pull: [{ id: 'a', label: 'A', to: '/a' }, { id: 'b', label: 'B', to: '/a?x=1' }, { id: 'c', label: 'C', act: { act: 'c', label: 'C' } }] }, '/a');
  assert.deepEqual(d.pull!.map((x) => x.id), ['b', 'c']);
  assert.equal(d.search, true);
});
test('a server that never answers ends as a failure, not a wait for ever', async () => {
  const never = ((_: string, i: RequestInit) => new Promise((_ok, no) => i.signal!.addEventListener('abort', () => no(new Error('aborted'))))) as unknown as typeof fetch;
  await assert.rejects(timedFetch('https://x.example.test', { method: 'GET', headers: {} }, never, 5));
});

test('only a page document is checked: the live map gets its figures as the site sent them', () => {
  assert.ok(isPage('/v/staff/visitors?q=a') && isPage('/v/') && isPage('/v') && isPage('/v?ref=a') && !isPage('/visits'));
  assert.ok(!isPage('/live-map') && !isPage('/live-map?now=1'));
});
