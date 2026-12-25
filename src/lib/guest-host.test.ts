import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestHost, guestRoute } from './guest-host.ts';

test('only a real domain that is not ours is a guest', () => {
  const own = 'https://tokenrocket.ca';
  for (const h of ['tokenrocket.ca', 'www.tokenrocket.ca', 'TokenRocket.ca:443', 'staging.tokenrocket.ca', 'localhost:3420', '127.0.0.1:3000', '172.30.5.4', 'tokenrocket:3000', '']) assert.equal(guestHost(h, own), null, h);
  assert.equal(guestHost('Jordan.Example:443', own), 'jordan.example');
  assert.equal(guestHost('nottokenrocket.ca', own), 'nottokenrocket.ca');
});
test('a guest host shows its page, the calls the page makes, and nothing of the portals', () => {
  assert.equal(guestRoute('/', 'jordan.example'), 'page');
  for (const p of ['/api/t', '/_next/image', '/images/a.png', '/og', '/p/jordan-lee/photo', '/internal/tls-allowed', '/p/jordan.example']) assert.equal(guestRoute(p, 'jordan.example'), 'pass', p);
  for (const p of ['/staff', '/admin/pages', '/contact', '/p/jordan-lee', '/p/other.example', '/account', '/robots.txt', '/apis']) assert.equal(guestRoute(p, 'jordan.example'), 'site', p);
});
