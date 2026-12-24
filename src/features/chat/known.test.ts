import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knownAnswer } from '@almash/kit/chat';
import { clientErrorKind } from '@almash/kit/client-error';
import { errorReport } from '@almash/kit/native-app/report-error';
import { tokenRocketChat } from './brand.ts';

const brand = tokenRocketChat({ services: [], settings: {} } as never);
const known = (text: string) => knownAnswer(brand, { history: [], text })?.reply ?? null;

test('REQ-103: a waiting chat answers what the site knows and leaves the visitor\'s own case to a person', () => {
  assert.match(known('What services do you offer?')!, /launch strategy/);
  assert.match(known('how do I start?')!, /enquiry form/);
  assert.equal(known('why is my project late?'), null);
  assert.equal(known('where is my invoice'), null);
  assert.equal(known('ok thanks'), null);
});

test('REQ-112: the phone app\'s largest error report fits the error route and counts as a crash', () => {
  const e = new Error('x'.repeat(900)); e.stack = 's'.repeat(9000);
  const r = errorReport(e, { path: '/account', version: '1.0.0', platform: 'ios' }, new Set())!;
  assert.ok(JSON.stringify({ k: 'client_error', kind: 'client_error', ...r }).length <= 8192);
  assert.equal(clientErrorKind({ message: r.message, origin: 'https://tokenrocket.ca' }), 'crash');
});
