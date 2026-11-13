import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CENTRAL_CAREERS, feedUrl, parseRoles, safeApplyUrl } from './feed.ts';

test('the contract shape: only this business, short plain text, the hub apply address', () => {
  const roles = parseRoles({ updated_at: '2026-11-13T00:00:00Z', roles: [
    { id: 'community-manager', title: 'Community Manager', business: 'tokenrocket', type: 'Full time', location: 'Remote', summary: 'Run daily community channels.', apply_url: 'https://almash.ca/careers/apply/community-manager', salary: '1000' },
    { id: 'detailer', title: 'Detailer', business: 'another', apply_url: 'https://almash.ca/careers/apply/detailer' },
    { id: 'bad id!', title: 'Bad', business: 'tokenrocket' }, { id: 'no-title', business: 'tokenrocket' }, null,
    { id: 'elsewhere', title: 'Sales', business: 'tokenrocket', apply_url: 'https://evil.example.test/apply' }
  ] })!;
  assert.deepEqual(roles.map((r) => r.id), ['community-manager', 'elsewhere']);
  assert.equal(roles[0]!.applyUrl, 'https://almash.ca/careers/apply/community-manager');
  assert.equal(roles[1]!.applyUrl, CENTRAL_CAREERS, 'an apply address off the hub is never used');
  assert.ok(!JSON.stringify(roles).includes('1000'), 'pay never passes through');
});
test('a feed in another shape is a failure, not an empty list', () => {
  assert.equal(parseRoles('<html>'), null); assert.equal(parseRoles(null), null); assert.equal(parseRoles({ roles: 'x' }), null); assert.equal(parseRoles([]), null);
  assert.deepEqual(parseRoles({ roles: [] }), []);
});
test('the feed address: the hub, or the host CAREERS_FEED_URL names', () => {
  assert.equal(feedUrl(), 'https://almash.ca/api/careers/roles?business=tokenrocket');
  assert.equal(feedUrl('https://hub.example.test/anything?x=1'), 'https://hub.example.test/api/careers/roles?business=tokenrocket');
  assert.equal(feedUrl('http://127.0.0.1:4010'), 'http://127.0.0.1:4010/api/careers/roles?business=tokenrocket');
  assert.equal(feedUrl('http://hub.example.test'), 'https://almash.ca/api/careers/roles?business=tokenrocket');
  assert.equal(feedUrl('javascript:alert(1)'), 'https://almash.ca/api/careers/roles?business=tokenrocket');
});
test('apply addresses', () => {
  assert.equal(safeApplyUrl('https://careers.almash.ca/apply/x'), 'https://careers.almash.ca/apply/x');
  assert.equal(safeApplyUrl('http://almash.ca/apply/x'), CENTRAL_CAREERS);
  assert.equal(safeApplyUrl('https://notalmash.ca/apply'), CENTRAL_CAREERS);
  assert.equal(safeApplyUrl(undefined), CENTRAL_CAREERS);
  assert.equal(safeApplyUrl('http://127.0.0.1:4010/apply/x', 'http://127.0.0.1:4010'), 'http://127.0.0.1:4010/apply/x');
});
