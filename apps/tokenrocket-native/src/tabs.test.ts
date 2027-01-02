import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tabFor } from './tabs.ts';

test('a path that is a tab names its portal and tab', () => {
  assert.deepEqual(tabFor('/account/updates', ['client']), { portal: 'client', tab: 'updates' });
  assert.deepEqual(tabFor('/staff/tasks', ['staff', 'admin']), { portal: 'staff', tab: 'tasks' });
  assert.deepEqual(tabFor('/services', []), { portal: 'site', tab: 'services' });
});

test('a row, a filter, another page or a portal the person does not have stays a page of its own', () => {
  for (const to of ['/staff/tasks?on=1', '/account/projects/1', '/services/community-growth', '/toString']) assert.equal(tabFor(to, ['client', 'staff']), null, to);
  assert.equal(tabFor('/staff/tasks', ['client']), null);
  assert.equal(tabFor('/account', []), null);
});

test('every portal and tab named is in src/portals', () => {
  const files = { site: 'public', client: 'client', investor: 'investor', staff: 'staff', admin: 'admin' };
  const src = readFileSync('src/tabs.ts', 'utf8');
  for (const [, portal, body] of src.matchAll(/portal: '(\w+)'.*tabs: \{(.*)\} \}/g)) {
    const file = readFileSync(`src/portals/${files[portal as keyof typeof files]}.ts`, 'utf8');
    assert.match(file, new RegExp(`id: '${portal}'`), portal);
    for (const [, id] of body!.matchAll(/: '(\w+)'/g)) assert.match(file, new RegExp(`(id: |view\\(|tab\\()'${id}'`), `${portal} ${id}`);
  }
});
