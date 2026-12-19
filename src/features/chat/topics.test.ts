import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handoffFor, rulesAgent } from '@almash/kit/chat';
import { tokenRocketChat } from './brand.ts';
import { HOLD } from './topics.ts';

const brand = tokenRocketChat({ services: [], settings: {} } as never);
const hold = async (text: string) => handoffFor(await rulesAgent(brand, { history: [], text })).hold;

test('REQ-103: a payment, legal or problem question gets a fixed answer at once', async () => {
  assert.match((await hold('where is my invoice'))!, /Invoices, payments and contracts/);
  assert.match((await hold('I need a lawyer for the token sale'))!, /legal advice/);
  assert.match((await hold('the campaign is not working'))!, /needs a person/);
  assert.equal(await hold('can I speak to a manager'), undefined);
  for (const l of Object.values(HOLD)) assert.ok(!/\$\d|@|\d{3}[- ]\d{4}/.test(l!));
});
