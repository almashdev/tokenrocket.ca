import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLink, parseRoles } from './feed.ts';

test('only this business\'s open roles are kept, as plain short text', () => {
  const roles = parseRoles({ roles: [
    { id: 'community-manager', title: 'Community Manager', business: 'tokenrocket', location: 'Remote', summary: 'Run daily community channels.', salary: '1000' },
    { id: 'detailer', title: 'Detailer', business: 'another' },
    { id: 'closed-one', title: 'Closed', business: 'tokenrocket', open: false },
    { id: 'bad id!', title: 'Bad' }, { id: 'no-title' }, null,
    { id: 'shared', title: 'Sales', businesses: ['tokenrocket', 'another'] }
  ] });
  assert.deepEqual(roles.map((r) => r.id), ['community-manager', 'shared']);
  assert.ok(!JSON.stringify(roles).includes('1000'), 'pay never passes through');
});
test('a feed in another shape gives no roles, not an error', () => {
  assert.deepEqual(parseRoles('<html>'), []); assert.deepEqual(parseRoles(null), []); assert.deepEqual(parseRoles({ roles: 'x' }), []);
});
test('apply opens the central application with the role selected', () => {
  assert.equal(applyLink('https://almash.example.test/careers/apply', 'community-manager'), 'https://almash.example.test/careers/apply?role=community-manager&business=tokenrocket');
});
