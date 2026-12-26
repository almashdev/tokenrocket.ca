import test from 'node:test';
import assert from 'node:assert/strict';
import { payPageFaults } from './lib/pay-page-check.ts';

const CSP = "default-src 'self'; script-src 'self' 'nonce-abc'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'";
const page = (over: Record<string, string> = {}) => new Headers({ 'content-security-policy': CSP, 'strict-transport-security': 'max-age=63072000', 'x-content-type-options': 'nosniff', ...over });
const OURS = '<script src="/_next/static/a.js" async nonce="abc"></script><script nonce="abc">1</script><script type="application/ld+json">{}</script>';

test('the payment page as we send it has no fault', () => assert.deepEqual(payPageFaults(page(), OURS), []));
test('a script somebody added is found, with its address', () => {
  assert.match(payPageFaults(page(), OURS + '<script src="https://bad.example/x.js"></script>').join(), /bad\.example\/x\.js is not ours/);
  assert.match(payPageFaults(page(), OURS + '<script src=/cdn-cgi/scripts/x.js></script>').join(), /cdn-cgi/);
  assert.match(payPageFaults(page(), OURS + '<script>steal()</script>').join(), /inside the page is not ours/);
});
test('a protection that is gone or opened is found', () => {
  assert.match(payPageFaults(new Headers(), OURS).join(), /allowed scripts is missing/);
  assert.match(payPageFaults(page({ 'content-security-policy': CSP.replace("connect-src 'self'", "connect-src 'self' https://bad.example") }), OURS).join(), /send data to https:\/\/bad\.example/);
  assert.match(payPageFaults(page({ 'content-security-policy': CSP.replace("'nonce-abc'", "'nonce-abc' 'unsafe-inline'") }), OURS).join(), /unsafe-inline/);
  assert.match(payPageFaults(page({ 'strict-transport-security': '' }), OURS).join(), /https only/);
});
